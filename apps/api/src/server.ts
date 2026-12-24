import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 4000);

app.listen(PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'API server started', port: PORT }));
});
