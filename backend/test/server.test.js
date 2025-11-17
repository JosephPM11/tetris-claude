const request = require('supertest');
const { app } = require('../server');
const fs = require('fs').promises;
const path = require('path');

// ==================== CONFIGURACIÓN DE PRUEBAS ====================
const TEST_DATA_FILE = path.join(__dirname, '..', 'data.json');

// Guardar y restaurar el contenido original de data.json
let originalData;

beforeAll(async () => {
    try {
        const data = await fs.readFile(TEST_DATA_FILE, 'utf-8');
        originalData = data;
    } catch (error) {
        originalData = '[]';
    }
});

afterAll(async () => {
    // Restaurar el archivo original después de las pruebas
    await fs.writeFile(TEST_DATA_FILE, originalData, 'utf-8');
});

beforeEach(async () => {
    // Limpiar data.json antes de cada prueba
    await fs.writeFile(TEST_DATA_FILE, '[]', 'utf-8');
});

// ==================== PRUEBAS POST /puntaje ====================
describe('POST /puntaje', () => {
    
    test('Debe retornar status 201 cuando se envía un puntaje válido', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 'TestPlayer',
                score: 1000
            });

        expect(response.status).toBe(201);
        expect(response.body).toHaveProperty('message');
        expect(response.body).toHaveProperty('data');
        expect(response.body.data.user).toBe('TestPlayer');
        expect(response.body.data.score).toBe(1000);
    });

    test('Debe retornar status 400 cuando user no es string', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 12345,
                score: 1000
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe retornar status 400 cuando score no es number', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 'TestPlayer',
                score: '1000'
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe retornar status 400 cuando user está vacío', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: '   ',
                score: 1000
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe retornar status 400 cuando score es negativo', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 'TestPlayer',
                score: -100
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe retornar status 400 cuando score no es entero', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 'TestPlayer',
                score: 100.5
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe retornar status 400 cuando faltan campos', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: 'TestPlayer'
            });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('error');
    });

    test('Debe guardar los puntajes ordenados de mayor a menor', async () => {
        // Enviar varios puntajes
        await request(app).post('/puntaje').send({ user: 'Player1', score: 500 });
        await request(app).post('/puntaje').send({ user: 'Player2', score: 1500 });
        await request(app).post('/puntaje').send({ user: 'Player3', score: 1000 });

        // Obtener ranking
        const response = await request(app).get('/puntajes');
        
        expect(response.body[0].score).toBe(1500);
        expect(response.body[1].score).toBe(1000);
        expect(response.body[2].score).toBe(500);
    });

    test('Debe mantener solo el top 20 puntajes', async () => {
        // Enviar 25 puntajes
        for (let i = 1; i <= 25; i++) {
            await request(app)
                .post('/puntaje')
                .send({ user: `Player${i}`, score: i * 100 });
        }

        // Verificar que solo hay 20
        const response = await request(app).get('/puntajes');
        expect(response.body.length).toBe(20);
        
        // Verificar que son los 20 más altos
        expect(response.body[0].score).toBe(2500);
        expect(response.body[19].score).toBe(600);
    });

    test('Debe eliminar espacios en blanco del nombre de usuario', async () => {
        const response = await request(app)
            .post('/puntaje')
            .send({
                user: '  TestPlayer  ',
                score: 1000
            });

        expect(response.status).toBe(201);
        expect(response.body.data.user).toBe('TestPlayer');
    });
});

// ==================== PRUEBAS GET /puntajes ====================
describe('GET /puntajes', () => {
    
    test('Debe retornar un array', async () => {
        const response = await request(app).get('/puntajes');

        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
    });

    test('Debe retornar array vacío cuando no hay puntajes', async () => {
        const response = await request(app).get('/puntajes');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('Debe retornar los puntajes con el formato correcto', async () => {
        // Agregar un puntaje
        await request(app)
            .post('/puntaje')
            .send({ user: 'TestPlayer', score: 1000 });

        // Obtener puntajes
        const response = await request(app).get('/puntajes');

        expect(response.status).toBe(200);
        expect(response.body.length).toBe(1);
        expect(response.body[0]).toHaveProperty('user');
        expect(response.body[0]).toHaveProperty('score');
        expect(response.body[0]).not.toHaveProperty('timestamp');
    });

    test('Debe retornar los puntajes ordenados de mayor a menor', async () => {
        // Agregar varios puntajes
        await request(app).post('/puntaje').send({ user: 'Alice', score: 800 });
        await request(app).post('/puntaje').send({ user: 'Bob', score: 1200 });
        await request(app).post('/puntaje').send({ user: 'Charlie', score: 500 });

        const response = await request(app).get('/puntajes');

        expect(response.status).toBe(200);
        expect(response.body[0].user).toBe('Bob');
        expect(response.body[0].score).toBe(1200);
        expect(response.body[1].user).toBe('Alice');
        expect(response.body[1].score).toBe(800);
        expect(response.body[2].user).toBe('Charlie');
        expect(response.body[2].score).toBe(500);
    });

    test('Debe retornar máximo 20 puntajes', async () => {
        // Agregar 30 puntajes
        for (let i = 1; i <= 30; i++) {
            await request(app)
                .post('/puntaje')
                .send({ user: `Player${i}`, score: i * 50 });
        }

        const response = await request(app).get('/puntajes');

        expect(response.status).toBe(200);
        expect(response.body.length).toBeLessThanOrEqual(20);
    });
});

// ==================== PRUEBAS RUTA RAÍZ ====================
describe('GET /', () => {
    
    test('Debe retornar información de la API', async () => {
        const response = await request(app).get('/');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('message');
        expect(response.body).toHaveProperty('version');
        expect(response.body).toHaveProperty('endpoints');
    });
});