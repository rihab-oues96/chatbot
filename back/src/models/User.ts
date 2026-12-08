import { Schema, model } from 'mongoose';
import { User, UserRole, UserStatus } from '../types';

interface UserDocument {
  _id: { toString(): string };
  email: string;
  username: string;
  password: string;
  role?: UserRole;
  status?: UserStatus;
  lastActiveAt?: Date;
  profileImage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    username: { type: String, required: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    status: { type: String, enum: ['active', 'blocked'], default: 'active' },
    lastActiveAt: { type: Date },
    profileImage: { type: String, default: null },
  },
  { timestamps: true }
);

export const UserCollection = model<UserDocument>('User', userSchema);

export const toUser = (doc: UserDocument): User => ({
  id: doc._id.toString(),
  email: doc.email,
  username: doc.username,
  password: doc.password,
  role: doc.role ?? 'user',
  status: doc.status ?? 'active',
  lastActiveAt: doc.lastActiveAt,
  profileImage: doc.profileImage,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const userModel = {
  create: async (
    user: Pick<User, 'email' | 'username' | 'password'> & Partial<Pick<User, 'role' | 'status' | 'profileImage'>>
  ): Promise<User> => {
    const created = await UserCollection.create(user);
    return toUser(created as unknown as UserDocument);
  },

  findByEmail: async (email: string): Promise<User | undefined> => {
    const user = await UserCollection.findOne({ email }).exec();
    return user ? toUser(user as unknown as UserDocument) : undefined;
  },

  findById: async (id: string): Promise<User | undefined> => {
    const user = await UserCollection.findById(id).exec();
    return user ? toUser(user as unknown as UserDocument) : undefined;
  },

  update: async (id: string, updates: Partial<User>): Promise<User | null> => {
    const updated = await UserCollection.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true,
    }).exec();

    return updated ? toUser(updated as unknown as UserDocument) : null;
  },

  touch: async (id: string): Promise<void> => {
    await UserCollection.updateOne({ _id: id }, { lastActiveAt: new Date() }, { timestamps: false }).exec();
  },

  delete: async (id: string): Promise<boolean> => {
    const result = await UserCollection.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  },
};
