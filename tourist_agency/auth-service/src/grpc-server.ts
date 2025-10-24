import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import { AuthController } from './controllers/auth';

// Load the protobuf
const PROTO_PATH = path.join(__dirname, '../src/protos/auth.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const authProto = grpc.loadPackageDefinition(packageDefinition).auth as any;

// gRPC service implementation
const authService = {
  login: async (call: any, callback: any) => {
    try {
      console.log('gRPC Login request received:', call.request);
      const { email, password } = call.request;
      
      const result = await AuthController.login(email, password);
      
      if (result.success && result.user) {
        callback(null, {
          success: true,
          message: result.message,
          user: {
            id: result.user.id,
            username: result.user.username,
            email: result.user.email,
            role: result.user.role,
            status: result.user.status
          },
          token: result.token || '',
          refresh_token: ''
        });
      } else {
        callback(null, {
          success: false,
          message: result.message,
          user: null,
          token: '',
          refresh_token: ''
        });
      }
    } catch (error) {
      console.error('gRPC Login error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  register: async (call: any, callback: any) => {
    try {
      console.log('gRPC Register request received:', call.request);
      const { username, email, password, role } = call.request;
      
      const result = await AuthController.register(username, email, password, role);
      
      if (result.success && result.user) {
        callback(null, {
          success: true,
          message: result.message,
          user: {
            id: result.user.id,
            username: result.user.username,
            email: result.user.email,
            role: result.user.role,
            status: result.user.status
          }
        });
      } else {
        callback(null, {
          success: false,
          message: result.message,
          user: null
        });
      }
    } catch (error) {
      console.error('gRPC Register error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  verifyToken: async (call: any, callback: any) => {
    try {
      console.log('gRPC VerifyToken request received');
      const { token } = call.request;
      
      const result = await AuthController.verifyToken(token);
      
      if (result.valid && result.user) {
        callback(null, {
          valid: true,
          user: {
            id: result.user.id,
            username: result.user.username,
            email: result.user.email,
            role: result.user.role,
            status: result.user.status
          },
          error: ''
        });
      } else {
        callback(null, {
          valid: false,
          user: null,
          error: result.error
        });
      }
    } catch (error) {
      console.error('gRPC VerifyToken error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  refreshToken: async (call: any, callback: any) => {
    try {
      console.log('gRPC RefreshToken request received');
      const { refresh_token } = call.request;
      
      const result = await AuthController.refreshToken(refresh_token);
      
      callback(null, {
        success: result.success,
        token: result.token || '',
        refresh_token: result.refreshToken || '',
        error: result.error || ''
      });
    } catch (error) {
      console.error('gRPC RefreshToken error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  }
};

export function startGrpcServer(port: number = 50051) {
  const server = new grpc.Server();
  
  server.addService(authProto.AuthService.service, authService);
  
  server.bindAsync(`0.0.0.0:${port}`, grpc.ServerCredentials.createInsecure(), (error, port) => {
    if (error) {
      console.error('Failed to start gRPC server:', error);
      return;
    }
    
    console.log(`-----------Auth gRPC server running on port ${port}-----------`);
    server.start();
  });
  
  return server;
}