// Grants (or with --revoke, removes) the admin role for an existing account.
// Usage: npm run make-admin -- user@example.com [--revoke]
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database';
import { userModel } from '../src/models/User';

const main = async () => {
  const args = process.argv.slice(2);
  const revoke = args.includes('--revoke');
  const email = args.find((arg) => !arg.startsWith('--'))?.trim().toLowerCase();

  if (!email) {
    console.error('Usage: npm run make-admin -- user@example.com [--revoke]');
    process.exit(1);
  }

  await connectDatabase();

  const user = await userModel.findByEmail(email);
  if (!user) {
    console.error(`No account found for ${email}. Register it in the app first.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const role = revoke ? 'user' : 'admin';
  await userModel.update(user.id, { role });
  console.log(`✅ ${email} now has the "${role}" role.`);

  await mongoose.disconnect();
};

main().catch(async (error) => {
  console.error('❌ Failed to update role:', error);
  await mongoose.disconnect();
  process.exit(1);
});
