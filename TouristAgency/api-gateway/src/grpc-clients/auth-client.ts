import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';

// Load the protobuf
const PROTO_PATH = path.join(__dirname, '../../src/protos/auth.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const authProto = grpc.loadPackageDefinition(packageDefinition).auth as any;

class AuthGrpcClient {
  private client: any;

  constructor() {
    const AUTH_GRPC_URL = process.env.AUTH_GRPC_URL || 'localhost:50051';
    this.client = new authProto.AuthService(
      AUTH_GRPC_URL,
      grpc.credentials.createInsecure()
    );
  }

  async login(email: string, password: string): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC Login request to auth service:', { email });
      
      this.client.login(
        { email, password },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC Login error:', error);
            reject(error);
          } else {
            console.log('gRPC Login response:', { success: response.success, message: response.message });
            resolve(response);
          }
        }
      );
    });
  }

  async register(username: string, email: string, password: string, role: string): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC Register request to auth service:', { username, email, role });
      
      this.client.register(
        { username, email, password, role },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC Register error:', error);
            reject(error);
          } else {
            console.log('gRPC Register response:', { success: response.success });
            resolve(response);
          }
        }
      );
    });
  }

  async verifyToken(token: string): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC VerifyToken request to auth service');
      
      this.client.verifyToken(
        { token },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC VerifyToken error:', error);
            reject(error);
          } else {
            console.log('gRPC VerifyToken response:', { valid: response.valid });
            resolve(response);
          }
        }
      );
    });
  }

  async refreshToken(refreshToken: string): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC RefreshToken request to auth service');
      
      this.client.refreshToken(
        { refresh_token: refreshToken },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC RefreshToken error:', error);
            reject(error);
          } else {
            console.log('gRPC RefreshToken response:', { success: response.success });
            resolve(response);
          }
        }
      );
    });
  }
}

export const authGrpcClient = new AuthGrpcClient();