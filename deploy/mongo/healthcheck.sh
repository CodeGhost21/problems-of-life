#!/bin/bash
# MongoDB's health check (compose.yaml), every 5 s: healthy once this node is the writable primary of its
# replica set. hello() needs no login. Only on first start, while the set does not exist yet, it logs in as
# root to make this node a one-node replica set. mongosh reads that login (.env.mongo) from its own
# environment, so the password is never in a command line, where `ps` would show it.
exec mongosh --quiet --norc --eval '
  const hello = db.hello();
  if (hello.setName) quit(hello.isWritablePrimary ? 0 : 1);
  if (!hello.isreplicaset) quit(1); // the first-start server of the entrypoint, still without --replSet
  const user = process.env.MONGO_INITDB_ROOT_USERNAME, pwd = process.env.MONGO_INITDB_ROOT_PASSWORD;
  if (!user || !pwd) {
    print("The replica set is not initiated, and there is no root login (.env.mongo) to initiate it.");
    quit(1);
  }
  db.getSiblingDB("admin").auth(user, pwd);
  try { rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "mongo:27017" }] }); } catch (e) { print(e.message); }
  quit(db.hello().isWritablePrimary ? 0 : 1);
'
