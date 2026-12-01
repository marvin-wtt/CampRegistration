import prisma from '../../client.js';
import { seedE2e } from './seed.js';

seedE2e()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
