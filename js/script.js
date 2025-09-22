document.addEventListener('DOMContentLoaded', () => {
    // --- FUNCIÓN PARA CARGAR MATHJAX DINÁMICAMENTE ---
    function loadMathJax() {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
        script.id = 'MathJax-script';
        script.async = true;
        document.head.appendChild(script);
        
        // Configuración global de MathJax
        window.MathJax = {
            tex: {
                inlineMath: [['$', '$'], ['\\(', '\\)']]
            },
            svg: {
                fontCache: 'global'
            }
        };
    }

    // --- Referencias a Elementos del DOM ---
    const startBtn = document.getElementById('start-btn');
    const restartBtn = document.getElementById('restart-btn');
    const coverPage = document.getElementById('cover-page');
    const appContainer = document.getElementById('app-container');
    const summaryContainer = document.getElementById('summary-container');
    
    const scoreDisplay = document.getElementById('score');
    const timerDisplay = document.getElementById('timer');
    const progressBar = document.getElementById('progress-bar');
    const questionCounterDisplay = document.getElementById('question-counter');
    const questionTextDisplay = document.getElementById('question-text');
    const optionsContainer = document.getElementById('options-container');

    const finalScoreDisplay = document.getElementById('final-score');
    const errorSummaryList = document.getElementById('error-summary-list');

    // --- Constantes y Estado del Juego ---
    const TOTAL_QUESTIONS_PER_ATTEMPT = 10;
    const TOTAL_QUESTIONS_TO_GENERATE = 100;

    let allGeneratedQuestions = [];
    let currentAttemptQuestions = [];
    let currentQuestionIndex = 0;
    let score = 0;
    let timer;
    let timeElapsed = 0;
    let userErrors = [];

    // --- GENERADOR DE PREGUNTAS ---

    const vars = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'p', 'q', 'r', 's', 'm', 'n', 'x', 'y', 'z'];
    const getRandomVar = () => vars[Math.floor(Math.random() * vars.length)];
    const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    /**
     * Genera una expresión aleatoria simple o compuesta.
     * @returns {{mathjax: string, c_code: string}}
     */
    function generateExpression() {
        const type = getRandomInt(1, 8); // 8 tipos de expresiones para variedad
        let v1 = getRandomVar(), v2 = getRandomVar(), v3 = getRandomVar(), v4 = getRandomVar();
        // Asegurar que las variables en la misma expresión sean distintas si es posible
        while (v2 === v1) v2 = getRandomVar();
        while (v3 === v1 || v3 === v2) v3 = getRandomVar();
        while (v4 === v1 || v4 === v2 || v4 === v3) v4 = getRandomVar();

        switch (type) {
            case 1: // a/b + c/d
                return {
                    mathjax: `\\frac{${v1}}{${v2}} + \\frac{${v3}}{${v4}}`,
                    c_code: `${v1}/${v2} + ${v3}/${v4}`
                };
            case 2: // (a+b)/(c-d)
                return {
                    mathjax: `\\frac{${v1} + ${v2}}{${v3} - ${v4}}`,
                    c_code: `(${v1}+${v2})/(${v3}-${v4})`
                };
            case 3: // a^2 / (b*c)
                return {
                    mathjax: `\\frac{${v1}^2}{${v2} \\cdot ${v3}}`,
                    c_code: `(${v1}*${v1})/(${v2}*${v3})`
                };
            case 4: // m + n/(p-q)
                return {
                    mathjax: `${v1} + \\frac{${v2}}{${v3}-${v4}}`,
                    c_code: `${v1} + ${v2}/(${v3}-${v4})`
                };
            case 5: // (a/b) + (c*d)/e
                 return {
                    mathjax: `\\frac{${v1}}{${v2}} + \\frac{${v3} \\cdot ${v4}}{${v1}}`,
                    c_code: `${v1}/${v2} + (${v3}*${v4})/${v1}`
                };
            case 6: // a^2 + 2ab + b^2
                return {
                    mathjax: `${v1}^2 + 2${v1}${v2} + ${v2}^2`,
                    c_code: `${v1}*${v1} + 2*${v1}*${v2} + ${v2}*${v2}`
                };
            case 7: // (a+(b/c))/(d-e)
                return {
                    mathjax: `\\frac{${v1} + \\frac{${v2}}{${v3}}}{${v4} - ${v1}}`,
                    c_code: `(${v1} + ${v2}/${v3})/(${v4}-${v1})`
                };
            case 8: // default case, similar to case 1
            default:
                return {
                    mathjax: `\\frac{${v1}^2}{${v2}^2} + \\frac{${v3}^2}{${v4}^2}`,
                    c_code: `(${v1}*${v1})/(${v2}*${v2}) + (${v3}*${v3})/(${v4}*${v4})`
                };
        }
    }

    /**
     * Genera un conjunto de 100 preguntas únicas.
     */
    function generateAllQuestions() {
        const questions = new Map();
        while (questions.size < TOTAL_QUESTIONS_TO_GENERATE) {
            const newExpression = generateExpression();
            // Usar el código C como clave para garantizar la unicidad
            if (!questions.has(newExpression.c_code)) {
                questions.set(newExpression.c_code, newExpression);
            }
        }
        allGeneratedQuestions = Array.from(questions.values());
    }

    // --- Lógica Principal del Quiz ---

    function startQuiz() {
        coverPage.classList.remove('cover-full');
        coverPage.classList.add('cover-shrunk');
        startBtn.classList.add('hidden');
        appContainer.classList.remove('hidden');
        summaryContainer.classList.add('hidden');
        
        score = 0;
        currentQuestionIndex = 0;
        userErrors = [];
        scoreDisplay.innerText = score;

        currentAttemptQuestions = getRandomQuestions(allGeneratedQuestions, TOTAL_QUESTIONS_PER_ATTEMPT);
        showQuestion();
        startTimer();
        updateProgressBar();
    }
    
    /**
     * Muestra la pregunta actual y el campo de respuesta.
     */
    function showQuestion() {
        resetState();
        const question = currentAttemptQuestions[currentQuestionIndex];
        questionCounterDisplay.innerText = `Pregunta ${currentQuestionIndex + 1} de ${TOTAL_QUESTIONS_PER_ATTEMPT}`;
        
        // Mostrar la expresión matemática usando MathJax
        questionTextDisplay.innerHTML = `$$${question.mathjax}$$`;
        if (window.MathJax && window.MathJax.typeset) {
            MathJax.typeset();
        }

        // Crear campo de texto y botón de revisión
        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'user-answer-input';
        input.placeholder = 'Escribe la expresión en C aquí...';
        input.autocomplete = 'off';
        
        const submitBtn = document.createElement('button');
        submitBtn.innerText = 'Revisar';
        submitBtn.id = 'submit-answer-btn';
        submitBtn.classList.add('option-btn'); // Reutiliza estilo de botón

        optionsContainer.appendChild(input);
        optionsContainer.appendChild(submitBtn);

        // Enfocar el campo de texto
        input.focus();

        // Event Listeners para la respuesta
        submitBtn.addEventListener('click', checkAnswer);
        input.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault(); // Evitar que el formulario se envíe
                checkAnswer();
            }
        });
    }

    /**
     * Procesa la respuesta de texto del usuario.
     */
    function checkAnswer() {
        const input = document.getElementById('user-answer-input');
        const submitBtn = document.getElementById('submit-answer-btn');
        if (!input || !submitBtn) return; // Evitar errores si se hace doble clic rápido

        // Deshabilitar controles para evitar envíos múltiples
        input.disabled = true;
        submitBtn.disabled = true;

        const userAnswer = input.value;
        const correctAnswer = currentAttemptQuestions[currentQuestionIndex].c_code;

        // Normalizar respuestas: quitar espacios y convertir a minúsculas
        const normalizedUserAnswer = userAnswer.replace(/\s+/g, '').toLowerCase();
        const normalizedCorrectAnswer = correctAnswer.replace(/\s+/g, '').toLowerCase();

        const isCorrect = normalizedUserAnswer === normalizedCorrectAnswer;

        if (isCorrect) {
            score += 10;
            scoreDisplay.innerText = score;
            input.classList.add('correct'); // Reutiliza clase para feedback visual
        } else {
            input.classList.add('incorrect');
            userErrors.push({
                question: currentAttemptQuestions[currentQuestionIndex],
                userAnswer: userAnswer || "(sin respuesta)" // Guardar respuesta original
            });
        }

        setTimeout(() => {
            currentQuestionIndex++;
            if (currentQuestionIndex < TOTAL_QUESTIONS_PER_ATTEMPT) {
                showQuestion();
                updateProgressBar();
            } else {
                endQuiz();
            }
        }, 1500); // Un poco más de tiempo para leer el feedback
    }
    
    function endQuiz() {
        clearInterval(timer);
        appContainer.classList.add('hidden');
        summaryContainer.classList.remove('hidden');
        finalScoreDisplay.innerText = score;
        showErrorSummary();
    }

    function showErrorSummary() {
        errorSummaryList.innerHTML = '';
        if (userErrors.length === 0) {
            errorSummaryList.innerHTML = '<li>¡Felicidades! No cometiste ningún error.</li>';
        } else {
            userErrors.forEach(error => {
                const li = document.createElement('li');
                // Mostrar la expresión, la respuesta del usuario y la respuesta correcta
                li.innerHTML = `
                    Expresión: <span>$$${error.question.mathjax}$$</span><br>
                    Tu respuesta: <span class="user-answer">${error.userAnswer}</span><br> 
                    Respuesta correcta: <span class="correct-answer">${error.question.c_code}</span>
                `;
                errorSummaryList.appendChild(li);
            });
            // Renderizar las expresiones de MathJax en el resumen
            if (window.MathJax && window.MathJax.typeset) {
                MathJax.typesetPromise();
            }
        }
    }

    // --- Funciones de Utilidad (sin cambios) ---

    function resetState() {
        while (optionsContainer.firstChild) {
            optionsContainer.removeChild(optionsContainer.firstChild);
        }
    }

    function updateProgressBar() {
        const progressPercent = (currentQuestionIndex / TOTAL_QUESTIONS_PER_ATTEMPT) * 100;
        progressBar.style.width = `${progressPercent}%`;
    }

    function startTimer() {
        clearInterval(timer);
        timeElapsed = 0;
        timerDisplay.innerText = timeElapsed;
        timer = setInterval(() => {
            timeElapsed++;
            timerDisplay.innerText = timeElapsed;
        }, 1000);
    }
    
    const shuffleArray = (array) => array.sort(() => Math.random() - 0.5);
    const getRandomQuestions = (sourceArray, numItems) => shuffleArray([...sourceArray]).slice(0, numItems);
    
    // --- INICIALIZACIÓN ---
    loadMathJax(); // Cargar la librería de matemáticas
    generateAllQuestions(); // Generar el nuevo banco de preguntas
    startBtn.addEventListener('click', startQuiz);
    restartBtn.addEventListener('click', startQuiz);
});