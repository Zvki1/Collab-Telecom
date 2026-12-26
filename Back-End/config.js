require("dotenv").config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name} (see .env.example)`);
  }
  return value;
}

module.exports = {
  JWT_SECRET: required("JWT_SECRET"),
  MONGO_URI: required("MONGO_URI"),
  PORT: process.env.PORT || 8000,
};
