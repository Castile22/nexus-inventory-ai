import { initDatabase } from './database';
import { seedDatabaseIfEmpty } from './seedData';

try {
  console.log('Initializing database...');
  initDatabase();
  console.log('Seeding initial data...');
  seedDatabaseIfEmpty();
  console.log('Setup finished successfully!');
} catch (error) {
  console.error('Error during database initialization:', error);
  process.exit(1);
}
