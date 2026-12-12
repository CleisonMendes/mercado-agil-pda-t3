import app from './app.js';

const porta = process.env.PORT || 3000;
app.listen(porta, () => {
  console.log(`API em http://localhost:${porta}`);
  console.log(`Swagger em http://localhost:${porta}/docs`);
});
