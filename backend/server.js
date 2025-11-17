const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');

// ==================== CONFIGURACIÓN ====================
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// ==================== MIDDLEWARES ====================
app.use(cors());
app.use(express.json());

// ==================== FUNCIONES AUXILIARES ====================
/**
 * Lee los puntajes del archivo data.json
 * @returns {Promise<Array>} Array con los puntajes
 */
async function readScores() {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        // Si el archivo no existe o está corrupto, retornar array vacío
        if (error.code === 'ENOENT') {
            await writeScores([]);
            return [];
        }
        console.error('Error al leer data.json:', error);
        return [];
    }
}

/**
 * Escribe los puntajes en el archivo data.json
 * @param {Array} scores - Array de puntajes a guardar
 * @returns {Promise<void>}
 */
async function writeScores(scores) {
    try {
        await fs.writeFile(DATA_FILE, JSON.stringify(scores, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error al escribir data.json:', error);
        throw error;
    }
}

/**
 * Valida los datos de un puntaje
 * @param {Object} data - Datos a validar
 * @returns {Object} { valid: boolean, error: string }
 */
function validateScore(data) {
    if (!data) {
        return { valid: false, error: 'No se recibieron datos' };
    }

    if (typeof data.user !== 'string') {
        return { valid: false, error: 'El campo user debe ser un string' };
    }

    if (data.user.trim() === '') {
        return { valid: false, error: 'El nombre de usuario no puede estar vacío' };
    }

    if (typeof data.score !== 'number') {
        return { valid: false, error: 'El campo score debe ser un número' };
    }

    if (data.score < 0) {
        return { valid: false, error: 'El puntaje no puede ser negativo' };
    }

    if (!Number.isInteger(data.score)) {
        return { valid: false, error: 'El puntaje debe ser un número entero' };
    }

    return { valid: true };
}

// ==================== ENDPOINTS ====================
/**
 * POST /puntaje
 * Guarda un nuevo puntaje en el ranking
 * Body: { user: string, score: number }
 * Respuestas:
 *   - 201: Puntaje guardado exitosamente
 *   - 400: Datos inválidos
 *   - 500: Error del servidor
 */
app.post('/puntaje', async (req, res) => {
    try {
        const { user, score } = req.body;

        // Validar datos
        const validation = validateScore({ user, score });
        if (!validation.valid) {
            return res.status(400).json({ 
                error: validation.error 
            });
        }

        // Leer puntajes actuales
        let scores = await readScores();

        // Agregar nuevo puntaje
        const newScore = {
            user: user.trim(),
            score: score,
            timestamp: new Date().toISOString()
        };
        scores.push(newScore);

        // Ordenar por puntaje descendente
        scores.sort((a, b) => b.score - a.score);

        // Guardar solo el top 20
        scores = scores.slice(0, 20);

        // Escribir en el archivo
        await writeScores(scores);

        // Responder con código 201
        return res.status(201).json({
            message: 'Puntaje guardado exitosamente',
            data: newScore
        });

    } catch (error) {
        console.error('Error en POST /puntaje:', error);
        return res.status(500).json({ 
            error: 'Error interno del servidor' 
        });
    }
});

/**
 * GET /puntajes
 * Obtiene el ranking de los mejores puntajes (top 20)
 * Respuestas:
 *   - 200: Array con los puntajes
 *   - 500: Error del servidor
 */
app.get('/puntajes', async (req, res) => {
    try {
        const scores = await readScores();
        
        // Retornar solo user y score (sin timestamp)
        const formattedScores = scores.map(({ user, score }) => ({
            user,
            score
        }));

        return res.status(200).json(formattedScores);

    } catch (error) {
        console.error('Error en GET /puntajes:', error);
        return res.status(500).json({ 
            error: 'Error interno del servidor' 
        });
    }
});

// ==================== RUTA RAÍZ ====================
app.get('/', (req, res) => {
    res.json({
        message: 'Tetris Backend API',
        version: '1.0.0',
        endpoints: {
            'POST /puntaje': 'Guardar un nuevo puntaje',
            'GET /puntajes': 'Obtener el ranking de puntajes'
        }
    });
});

// ==================== INICIALIZACIÓN ====================
/**
 * Inicializa el archivo data.json si no existe
 */
async function initDataFile() {
    try {
        await fs.access(DATA_FILE);
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.log('Creando archivo data.json...');
            await writeScores([]);
        }
    }
}

// ==================== SERVIDOR ====================
/**
 * Inicia el servidor
 */
async function startServer() {
    try {
        await initDataFile();
        
        const server = app.listen(PORT, () => {
            console.log('='.repeat(50));
            console.log(`🎮 Servidor Tetris Backend ejecutándose`);
            console.log(`📡 Puerto: ${PORT}`);
            console.log(`🌐 URL: http://localhost:${PORT}`);
            console.log('='.repeat(50));
        });

        return server;
    } catch (error) {
        console.error('Error al iniciar el servidor:', error);
        process.exit(1);
    }
}

// Iniciar servidor solo si no estamos en modo test
if (require.main === module) {
    startServer();
}

// ==================== EXPORTS PARA TESTING ====================
module.exports = { app, startServer };