// ==================== CONFIGURACIÓN Y CONSTANTES ====================
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30;
canvas.width = COLS * BLOCK_SIZE;
canvas.height = ROWS * BLOCK_SIZE;

// Colores de las piezas
const COLORS = {
    T: '#9b59b6',
    I: '#3498db',
    S: '#2ecc71',
    Z: '#e74c3c',
    L: '#f39c12',
    O: '#f1c40f',
    J: '#1abc9c',
    EMPTY: '#000000'
};

// Definición de las piezas Tetromino
const PIECES = {
    T: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
    ],
    I: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ],
    S: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0]
    ],
    Z: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0]
    ],
    L: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0]
    ],
    O: [
        [1, 1],
        [1, 1]
    ],
    J: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0]
    ]
};

// ==================== VARIABLES GLOBALES DEL JUEGO ====================
let board = [];
let currentPiece = null;
let currentX = 0;
let currentY = 0;
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let isPaused = false;
let gameLoop = null;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

// URL del backend
const BACKEND_URL = 'http://localhost:3000';

// ==================== INICIALIZACIÓN ====================
function initBoard() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function resetGame() {
    initBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    isPaused = false;
    dropInterval = 1000;
    updateScore();
    updateLevel();
    updateLines();
    document.getElementById('gameOver').classList.add('hidden');
    spawnPiece();
    if (gameLoop) cancelAnimationFrame(gameLoop);
    lastTime = 0;
    gameLoop = requestAnimationFrame(update);
}

// ==================== GESTIÓN DE PIEZAS ====================
function spawnPiece() {
    const pieces = Object.keys(PIECES);
    const randomPiece = pieces[Math.floor(Math.random() * pieces.length)];
    currentPiece = {
        shape: PIECES[randomPiece],
        type: randomPiece,
        color: COLORS[randomPiece]
    };
    currentX = Math.floor(COLS / 2) - Math.floor(currentPiece.shape[0].length / 2);
    currentY = 0;
    
    if (collision(currentX, currentY, currentPiece.shape)) {
        endGame();
    }
}

function rotatePiece() {
    if (gameOver || isPaused) return;
    
    const rotated = currentPiece.shape[0].map((_, i) =>
        currentPiece.shape.map(row => row[i]).reverse()
    );
    
    // Intentar rotar con wall kicks
    const kicks = [0, 1, -1, 2, -2];
    for (let kick of kicks) {
        if (!collision(currentX + kick, currentY, rotated)) {
            currentPiece.shape = rotated;
            currentX += kick;
            return;
        }
    }
}

// ==================== DETECCIÓN DE COLISIONES ====================
function collision(x, y, shape) {
    for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
            if (shape[row][col]) {
                const newX = x + col;
                const newY = y + row;
                
                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return true;
                }
                
                if (newY >= 0 && board[newY][newX]) {
                    return true;
                }
            }
        }
    }
    return false;
}

// ==================== MOVIMIENTO ====================
function moveLeft() {
    if (gameOver || isPaused) return;
    if (!collision(currentX - 1, currentY, currentPiece.shape)) {
        currentX--;
    }
}

function moveRight() {
    if (gameOver || isPaused) return;
    if (!collision(currentX + 1, currentY, currentPiece.shape)) {
        currentX++;
    }
}

function moveDown() {
    if (gameOver || isPaused) return;
    if (!collision(currentX, currentY + 1, currentPiece.shape)) {
        currentY++;
        score += 1;
        updateScore();
    } else {
        mergePiece();
    }
}

function hardDrop() {
    if (gameOver || isPaused) return;
    let dropDistance = 0;
    while (!collision(currentX, currentY + 1, currentPiece.shape)) {
        currentY++;
        dropDistance++;
    }
    score += dropDistance * 2;
    updateScore();
    mergePiece();
}

// ==================== MERGE Y LÍNEAS ====================
function mergePiece() {
    for (let row = 0; row < currentPiece.shape.length; row++) {
        for (let col = 0; col < currentPiece.shape[row].length; col++) {
            if (currentPiece.shape[row][col]) {
                const boardY = currentY + row;
                const boardX = currentX + col;
                if (boardY >= 0) {
                    board[boardY][boardX] = currentPiece.type;
                }
            }
        }
    }
    
    clearLines();
    spawnPiece();
}

function clearLines() {
    let linesCleared = 0;
    
    for (let row = ROWS - 1; row >= 0; row--) {
        if (board[row].every(cell => cell !== 0)) {
            board.splice(row, 1);
            board.unshift(Array(COLS).fill(0));
            linesCleared++;
            row++;
        }
    }
    
    if (linesCleared > 0) {
        lines += linesCleared;
        
        // Sistema de puntuación
        const points = [0, 100, 300, 500, 800];
        score += points[linesCleared] * level;
        
        updateLines();
        updateScore();
        
        // Incrementar nivel cada 10 líneas
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel !== level) {
            level = newLevel;
            dropInterval = Math.max(100, 1000 - (level - 1) * 100);
            updateLevel();
        }
    }
}

// ==================== RENDERIZADO ====================
function draw() {
    // Limpiar canvas
    ctx.fillStyle = COLORS.EMPTY;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Dibujar tablero
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            if (board[row][col]) {
                ctx.fillStyle = COLORS[board[row][col]];
                ctx.fillRect(col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
                ctx.strokeStyle = '#000';
                ctx.strokeRect(col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
            }
        }
    }
    
    // Dibujar pieza actual
    if (currentPiece) {
        ctx.fillStyle = currentPiece.color;
        for (let row = 0; row < currentPiece.shape.length; row++) {
            for (let col = 0; col < currentPiece.shape[row].length; col++) {
                if (currentPiece.shape[row][col]) {
                    ctx.fillRect(
                        (currentX + col) * BLOCK_SIZE,
                        (currentY + row) * BLOCK_SIZE,
                        BLOCK_SIZE,
                        BLOCK_SIZE
                    );
                    ctx.strokeStyle = '#000';
                    ctx.strokeRect(
                        (currentX + col) * BLOCK_SIZE,
                        (currentY + row) * BLOCK_SIZE,
                        BLOCK_SIZE,
                        BLOCK_SIZE
                    );
                }
            }
        }
    }
    
    // Dibujar grid
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= ROWS; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * BLOCK_SIZE);
        ctx.lineTo(canvas.width, i * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let i = 0; i <= COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * BLOCK_SIZE, 0);
        ctx.lineTo(i * BLOCK_SIZE, canvas.height);
        ctx.stroke();
    }
}

// ==================== GAME LOOP ====================
function update(time = 0) {
    if (gameOver) return;
    
    const deltaTime = time - lastTime;
    lastTime = time;
    
    if (!isPaused) {
        dropCounter += deltaTime;
        if (dropCounter > dropInterval) {
            moveDown();
            dropCounter = 0;
        }
    }
    
    draw();
    gameLoop = requestAnimationFrame(update);
}

// ==================== UI UPDATES ====================
function updateScore() {
    document.getElementById('score').textContent = score;
}

function updateLevel() {
    document.getElementById('level').textContent = level;
}

function updateLines() {
    document.getElementById('lines').textContent = lines;
}

// ==================== GAME OVER ====================
function endGame() {
    gameOver = true;
    if (gameLoop) cancelAnimationFrame(gameLoop);
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').classList.remove('hidden');
}

// ==================== CONTROLES DE TECLADO ====================
document.addEventListener('keydown', (e) => {
    if (gameOver && e.key !== 'r' && e.key !== 'R') return;
    
    switch (e.key) {
        case 'ArrowLeft':
            e.preventDefault();
            moveLeft();
            break;
        case 'ArrowRight':
            e.preventDefault();
            moveRight();
            break;
        case 'ArrowDown':
            e.preventDefault();
            moveDown();
            dropCounter = 0;
            break;
        case 'ArrowUp':
            e.preventDefault();
            rotatePiece();
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
        case 'p':
        case 'P':
            e.preventDefault();
            togglePause();
            break;
        case 'r':
        case 'R':
            e.preventDefault();
            resetGame();
            break;
    }
    draw();
});

function togglePause() {
    if (gameOver) return;
    isPaused = !isPaused;
    if (!isPaused && gameLoop === null) {
        gameLoop = requestAnimationFrame(update);
    }
}

// ==================== BACKEND INTEGRATION ====================
// Función para guardar puntaje
async function saveScore() {
    const playerName = document.getElementById('player').value.trim();
    const messageDiv = document.getElementById('saveMessage');
    
    if (!playerName) {
        showMessage('Por favor ingresa tu nombre', 'error');
        return;
    }
    
    if (score === 0) {
        showMessage('No puedes guardar un puntaje de 0', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${BACKEND_URL}/puntaje`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                user: playerName,
                score: score
            })
        });
        
        if (response.status === 201) {
            showMessage('¡Puntaje guardado exitosamente!', 'success');
            document.getElementById('player').value = '';
            loadRanking();
        } else {
            showMessage('Error al guardar el puntaje', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('Error de conexión con el servidor', 'error');
    }
}

// Función para cargar el ranking
async function loadRanking() {
    const rankingDiv = document.getElementById('ranking');
    rankingDiv.innerHTML = '<p class="loading">Cargando ranking...</p>';
    
    try {
        const response = await fetch(`${BACKEND_URL}/puntajes`);
        
        if (!response.ok) {
            throw new Error('Error al cargar el ranking');
        }
        
        const data = await response.json();
        displayRanking(data);
    } catch (error) {
        console.error('Error:', error);
        rankingDiv.innerHTML = '<p class="error-message">Error al cargar el ranking. Verifica que el servidor esté ejecutándose.</p>';
    }
}

// Función para mostrar el ranking con protección XSS
function displayRanking(scores) {
    const rankingDiv = document.getElementById('ranking');
    
    if (!scores || scores.length === 0) {
        rankingDiv.innerHTML = '<p class="loading">No hay puntajes registrados aún</p>';
        return;
    }
    
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    thead.innerHTML = `
        <tr>
            <th>Posición</th>
            <th>Jugador</th>
            <th>Puntuación</th>
        </tr>
    `;
    table.appendChild(thead);
    
    const tbody = document.createElement('tbody');
    scores.forEach((entry, index) => {
        const tr = document.createElement('tr');
        
        const tdRank = document.createElement('td');
        tdRank.className = 'rank';
        
        // Medallas para el top 3
        const medal = ['🥇', '🥈', '🥉'][index];
        tdRank.innerHTML = medal ? `<span class="medal">${medal}</span>` : `#${index + 1}`;
        
        const tdUser = document.createElement('td');
        // Protección XSS: usar textContent en lugar de innerHTML
        tdUser.textContent = entry.user;
        
        const tdScore = document.createElement('td');
        tdScore.textContent = entry.score.toLocaleString();
        
        tr.appendChild(tdRank);
        tr.appendChild(tdUser);
        tr.appendChild(tdScore);
        tbody.appendChild(tr);
    });
    
    table.appendChild(tbody);
    rankingDiv.innerHTML = '';
    rankingDiv.appendChild(table);
}

// Función para mostrar mensajes
function showMessage(text, type) {
    const messageDiv = document.getElementById('saveMessage');
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.remove('hidden');
    
    setTimeout(() => {
        messageDiv.classList.add('hidden');
    }, 3000);
}

// ==================== EVENT LISTENERS ====================
document.getElementById('saveBtn').addEventListener('click', saveScore);
document.getElementById('refresh').addEventListener('click', loadRanking);
document.getElementById('restartBtn').addEventListener('click', resetGame);

// ==================== INICIAR JUEGO ====================
initBoard();
spawnPiece();
updateScore();
updateLevel();
updateLines();
loadRanking();
gameLoop = requestAnimationFrame(update);