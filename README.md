# TarjePAFI · Web App

Aplicación web de **TarjePAFI** (PafiSolutions): Smart Campus con credenciales NFC y lectores IoT para la UPC, sede San Miguel.

El código está en [`webapp/`](webapp/). Su [README](webapp/README.md) explica cómo correrla, de dónde sale la API, los usuarios demo, la arquitectura DDD, la tabla de trazabilidad y el guion de la demo.

```bash
cd webapp
npm install
npm start
```

- Aplicación: http://localhost:4781
- API: https://tarjepafi-api-pafi7k2.azurewebsites.net/api/v1 (backend `tarjepafi-backend`, desplegado en Azure; la primera respuesta puede tardar hasta un minuto)
