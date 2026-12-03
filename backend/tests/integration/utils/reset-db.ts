import prisma from './prisma.js';
import { truncateTables } from '../../../prisma/scripts/truncate.js';

export default () => truncateTables(prisma);
