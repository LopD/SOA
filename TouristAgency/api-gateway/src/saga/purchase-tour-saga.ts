import { authGrpcClient } from '../grpc-clients/auth-client';
import { tourGrpcClient } from '../grpc-clients/tour-client';
import { trace, context as otelContext, SpanStatusCode, SpanKind } from '@opentelemetry/api';

export interface SagaStep {
  name: string;
  execute: (context: any) => Promise<any>;
  compensate: (context: any) => Promise<void>;
}

export interface SagaContext {
  userId: number;
  tourId: string;
  amount: number;
  userToken: string;
  reservationId?: string;
  paymentId?: string;
  purchaseId?: string;
}

export class PurchaseTourSaga {
  private steps: SagaStep[] = [];
  private completedSteps: string[] = [];

  constructor() {
    // Step 1: Validate user and tour
    this.steps.push({
      name: 'validateUserAndTour',
      execute: this.validateUserAndTour.bind(this),
      compensate: this.compensateValidation.bind(this)
    });

    // Step 2: Reserve tour capacity
    this.steps.push({
      name: 'reserveTourCapacity',
      execute: this.reserveTourCapacity.bind(this),
      compensate: this.compensateReservation.bind(this)
    });

    // Step 3: Process payment
    this.steps.push({
      name: 'processPayment',
      execute: this.processPayment.bind(this),
      compensate: this.compensatePayment.bind(this)
    });

    // Step 4: Confirm purchase
    this.steps.push({
      name: 'confirmPurchase',
      execute: this.confirmPurchase.bind(this),
      compensate: this.compensatePurchase.bind(this)
    });
  }

  async execute(context: SagaContext): Promise<{ success: boolean; message: string; data?: any; error?: string }> {
    const tracer = trace.getTracer('saga-orchestrator');
    const mainSpan = tracer.startSpan('purchase-tour-saga', {
      kind: SpanKind.INTERNAL,
      attributes: {
        'saga.type': 'purchase-tour',
        'saga.user_id': context.userId,
        'saga.tour_id': context.tourId,
        'saga.steps.total': this.steps.length
      }
    });

    console.log(`SAGA: Starting tour purchase for user ${context.userId}, tour ${context.tourId}`);

    try {
      return await otelContext.with(trace.setSpan(otelContext.active(), mainSpan), async () => {
        // Execute all steps sequentially
        for (let i = 0; i < this.steps.length; i++) {
          const step = this.steps[i];
          const stepSpan = tracer.startSpan(`saga-step-${step.name}`, {
            kind: SpanKind.INTERNAL,
            attributes: {
              'saga.step.name': step.name,
              'saga.step.index': i + 1,
              'saga.step.total': this.steps.length
            }
          });

          console.log(`SAGA: Executing step ${step.name}`);
          
          try {
            await otelContext.with(trace.setSpan(otelContext.active(), stepSpan), async () => {
              const result = await step.execute(context);
              stepSpan.setAttributes({
                'saga.step.status': 'completed',
                'saga.step.result': typeof result === 'object' ? JSON.stringify(result) : String(result)
              });
            });
            
            this.completedSteps.push(step.name);
            console.log(` SAGA: Step ${step.name} completed successfully`);
            stepSpan.setStatus({ code: SpanStatusCode.OK });
            stepSpan.end();
          } catch (stepError) {
            console.error(` SAGA: Step ${step.name} failed:`, stepError);
            
            stepSpan.setAttributes({
              'saga.step.status': 'failed',
              'saga.step.error': stepError instanceof Error ? stepError.message : 'Unknown error'
            });
            stepSpan.setStatus({ 
              code: SpanStatusCode.ERROR, 
              message: stepError instanceof Error ? stepError.message : 'Step failed'
            });
            stepSpan.end();
            
            // Start compensation process
            await this.compensate(context, tracer);
            
            mainSpan.setAttributes({
              'saga.status': 'failed',
              'saga.failed_step': step.name,
              'saga.completed_steps': this.completedSteps.length
            });
            mainSpan.setStatus({ code: SpanStatusCode.ERROR, message: `Failed at step: ${step.name}` });
            
            return {
              success: false,
              message: `Tour purchase failed at step: ${step.name}`,
              error: stepError instanceof Error ? stepError.message : 'Unknown error'
            };
          }
        }

        mainSpan.setAttributes({
          'saga.status': 'completed',
          'saga.completed_steps': this.completedSteps.length,
          'saga.purchase_id': context.purchaseId || ''
        });
        mainSpan.setStatus({ code: SpanStatusCode.OK });
        
        console.log(` SAGA: Tour purchase completed successfully`);
        return {
          success: true,
          message: 'Tour purchase completed successfully',
          data: {
            purchaseId: context.purchaseId,
            tourId: context.tourId,
            userId: context.userId,
            amount: context.amount
          }
        };
      });
    } catch (sagaError) {
      console.error(` SAGA: Fatal error during tour purchase:`, sagaError);
      
      mainSpan.setAttributes({
        'saga.status': 'fatal_error',
        'saga.error': sagaError instanceof Error ? sagaError.message : 'Unknown system error'
      });
      mainSpan.setStatus({ 
        code: SpanStatusCode.ERROR, 
        message: sagaError instanceof Error ? sagaError.message : 'Fatal error'
      });
      
      // Attempt compensation
      await this.compensate(context, tracer);
      
      return {
        success: false,
        message: 'Tour purchase failed due to system error',
        error: sagaError instanceof Error ? sagaError.message : 'Unknown system error'
      };
    } finally {
      mainSpan.end();
    }
  }

  private async compensate(context: SagaContext, tracer?: any): Promise<void> {
    const effectiveTracer = tracer || trace.getTracer('saga-orchestrator');
    const compensationSpan = effectiveTracer.startSpan('saga-compensation', {
      kind: SpanKind.INTERNAL,
      attributes: {
        'saga.compensation.steps_count': this.completedSteps.length,
        'saga.compensation.steps': JSON.stringify(this.completedSteps)
      }
    });

    console.log(` SAGA: Starting compensation for ${this.completedSteps.length} completed steps`);

    try {
      // Execute compensation actions in reverse order
      const reversedSteps = [...this.completedSteps].reverse();
      
      for (let i = 0; i < reversedSteps.length; i++) {
        const stepName = reversedSteps[i];
        const step = this.steps.find(s => s.name === stepName);
        
        if (step) {
          const compensateStepSpan = effectiveTracer.startSpan(`saga-compensate-${stepName}`, {
            kind: SpanKind.INTERNAL,
            attributes: {
              'saga.compensation.step.name': stepName,
              'saga.compensation.step.index': i + 1,
              'saga.compensation.step.total': reversedSteps.length
            }
          });

          try {
            console.log(` SAGA: Compensating step ${stepName}`);
            await step.compensate(context);
            console.log(` SAGA: Successfully compensated step ${stepName}`);
            
            compensateStepSpan.setAttributes({
              'saga.compensation.step.status': 'completed'
            });
            compensateStepSpan.setStatus({ code: SpanStatusCode.OK });
          } catch (compensationError) {
            console.error(` SAGA: Compensation failed for step ${stepName}:`, compensationError);
            
            compensateStepSpan.setAttributes({
              'saga.compensation.step.status': 'failed',
              'saga.compensation.step.error': compensationError instanceof Error ? compensationError.message : 'Unknown error'
            });
            compensateStepSpan.setStatus({ 
              code: SpanStatusCode.ERROR, 
              message: compensationError instanceof Error ? compensationError.message : 'Compensation failed'
            });
            // Continue with other compensations even if one fails
          } finally {
            compensateStepSpan.end();
          }
        }
      }

      compensationSpan.setAttributes({
        'saga.compensation.status': 'completed'
      });
      compensationSpan.setStatus({ code: SpanStatusCode.OK });
      console.log(` SAGA: Compensation process completed`);
    } catch (error) {
      compensationSpan.setAttributes({
        'saga.compensation.status': 'failed',
        'saga.compensation.error': error instanceof Error ? error.message : 'Unknown error'
      });
      compensationSpan.setStatus({ 
        code: SpanStatusCode.ERROR, 
        message: error instanceof Error ? error.message : 'Compensation process failed'
      });
      throw error;
    } finally {
      compensationSpan.end();
    }
  }

  // Step implementations
  private async validateUserAndTour(context: SagaContext): Promise<void> {
    // User is already validated in the API endpoint middleware
    // No additional user validation needed here
    console.log(` SAGA: User ${context.userId} is valid and active`);

    // Validate tour exists and is available for purchase
    const tourResponse = await tourGrpcClient.getTour(context.tourId, context.userId);
    if (!tourResponse.success) {
      throw new Error('Tour not found or not available');
    }

    // For demo purposes, allow draft tours to be purchased
    // In production, only published tours should be purchasable
    if (tourResponse.tour.status !== 'published' && tourResponse.tour.status !== 'draft') {
      throw new Error('Tour is not available for purchase');
    }

    // Set a default price for draft tours if price is 0
    if (tourResponse.tour.price === 0) {
      console.log(' SAGA: Setting demo price for tour without price');
      context.amount = 100; // Demo price in RSD
    } else {
      context.amount = tourResponse.tour.price;
    }
    
    console.log(` SAGA: Tour price validated: ${context.amount} RSD`);
  }

  private async compensateValidation(context: SagaContext): Promise<void> {
    // No compensation needed for validation step
    console.log(' SAGA: No compensation needed for validation step');
  }

  private async reserveTourCapacity(context: SagaContext): Promise<void> {
    // Simulate tour capacity reservation
    // In real implementation, this would call a tour capacity management service
    const reservationId = `res_${Date.now()}_${context.userId}`;
    context.reservationId = reservationId;
    
    console.log(` SAGA: Reserved tour capacity with ID: ${reservationId}`);
    
    // Simulate potential failure (disabled for testing)
    // if (Math.random() < 0.1) {
    //   throw new Error('Tour capacity is full, no available spots');
    // }
  }

  private async compensateReservation(context: SagaContext): Promise<void> {
    if (context.reservationId) {
      // Cancel the reservation
      console.log(` SAGA: Canceling reservation ${context.reservationId}`);
      // In real implementation: await tourCapacityService.cancelReservation(context.reservationId);
    }
  }

  private async processPayment(context: SagaContext): Promise<void> {
    // Simulate payment processing
    // In real implementation, this would call a payment service
    const paymentId = `pay_${Date.now()}_${context.userId}`;
    context.paymentId = paymentId;
    
    console.log(` SAGA: Processing payment of ${context.amount} RSD with ID: ${paymentId}`);
    
    // Simulate payment processing time
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Simulate potential payment failure (disabled for testing)
    // if (Math.random() < 0.05) {
    //   throw new Error('Payment processing failed - insufficient funds');
    // }
    
    console.log(` SAGA: Payment processed successfully`);
  }

  private async compensatePayment(context: SagaContext): Promise<void> {
    if (context.paymentId) {
      // Refund the payment
      console.log(` SAGA: Refunding payment ${context.paymentId} of ${context.amount} RSD`);
      // In real implementation: await paymentService.refund(context.paymentId, context.amount);
    }
  }

  private async confirmPurchase(context: SagaContext): Promise<void> {
    // Create final purchase record
    const purchaseId = `pur_${Date.now()}_${context.userId}_${context.tourId}`;
    context.purchaseId = purchaseId;
    
    console.log(` SAGA: Confirming purchase with ID: ${purchaseId}`);
    
    // Actually create purchase token in database
    try {
      // First add tour to cart
      const addToCartResponse = await fetch('http://localhost:3005/api/cart/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${context.userToken}`
        },
        body: JSON.stringify({ tourId: context.tourId })
      });

      if (!addToCartResponse.ok) {
        console.warn('Failed to add to cart:', await addToCartResponse.text());
      }

      // Then checkout cart to create purchase token
      const checkoutResponse = await fetch('http://localhost:3005/api/cart/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${context.userToken}`
        }
      });

      if (!checkoutResponse.ok) {
        throw new Error(`Checkout failed: ${await checkoutResponse.text()}`);
      }

      const checkoutData = await checkoutResponse.json();
      console.log(` SAGA: Purchase token created:`, checkoutData);
      
    } catch (error) {
      console.error('Error creating purchase token:', error);
      throw error; // Actually fail the SAGA if we can't create the purchase token
    }
    
    console.log(` SAGA: Purchase confirmed successfully`);
  }

  private async compensatePurchase(context: SagaContext): Promise<void> {
    if (context.purchaseId) {
      // Cancel the purchase record
      console.log(` SAGA: Canceling purchase record ${context.purchaseId}`);
      // In real implementation: await purchaseService.cancelPurchase(context.purchaseId);
    }
  }
}

export const purchaseTourSaga = new PurchaseTourSaga();