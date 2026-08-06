import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(3001),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgresql', 'postgres'] })
    .required(),
  JWT_SECRET: Joi.string().min(1).required(),
  JWT_EXPIRES_IN: Joi.string().default('1h'),
  WEB_URL: Joi.string().uri().default('http://localhost:3000'),
  MAX_FILE_SIZE_BYTES: Joi.number()
    .integer()
    .positive()
    .max(2147483647)
    .default(1024 * 1024 * 1024),
  UPLOAD_ROOT: Joi.string().min(1).default('./uploads'),
});
