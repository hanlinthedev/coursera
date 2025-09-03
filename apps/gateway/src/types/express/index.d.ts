import 'express';
import { User } from 'src/dto/user.dto';

declare module 'express' {
  export interface Request {
    user?: User;
  }
}
