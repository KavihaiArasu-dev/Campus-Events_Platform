// Initialize single-node replica set rs0 if not already initiated.
try {
  const status = rs.status();
  print(`Replica set already initialized: ${status.set}`);
} catch {
  rs.initiate({
    _id: 'rs0',
    members: [{ _id: 0, host: 'mongo:27017' }],
  });
  print('Replica set rs0 initiated.');
}
