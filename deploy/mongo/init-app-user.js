// Runs once, when the database is first created (docker-entrypoint-initdb.d), as the root user.
// The app gets its own user: read and write on its database, plus dbAdmin for validators and indexes.
const name = process.env.MONGO_APP_DB || "problems_of_life";
const user = process.env.MONGO_APP_USER;
const pwd = process.env.MONGO_APP_PASSWORD;
if (!user || !pwd) throw new Error("MONGO_APP_USER and MONGO_APP_PASSWORD must be set in .env.mongo");
db.getSiblingDB(name).createUser({ user, pwd, roles: [{ role: "readWrite", db: name }, { role: "dbAdmin", db: name }] });
