export const API_BASE =
  typeof window !== 'undefined' &&
  window.location.hostname === 'localhost'
    ? 'http://localhost:8080/Coffee-Tec-Render/api'
    : 'https://coffee-tec-backend.onrender.com/CoffeeTecBackend/api';