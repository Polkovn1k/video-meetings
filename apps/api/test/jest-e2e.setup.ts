import { config } from 'dotenv';
import { resolve } from 'path';

process.env.UPLOAD_ROOT = resolve(__dirname, '../.uploads-e2e');
process.env.MAX_FILE_SIZE_BYTES = '5242880';

config({ path: resolve(__dirname, '../.env') });
