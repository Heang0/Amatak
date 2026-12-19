import bcrypt from 'bcryptjs';
import { makeModel } from '../db/postgresCompat.js';

const User = makeModel('User');
const OriginalCreate = User.create;
User.create = async function (data, session) {
  if (data.password) data = { ...data, password: await bcrypt.hash(data.password, await bcrypt.genSalt(12)) };
  const doc = await OriginalCreate(data,session);
  doc.matchPassword = async entered => !!doc.password && typeof entered === 'string' && await bcrypt.compare(entered, doc.password);
  return doc;
};
export default User;
