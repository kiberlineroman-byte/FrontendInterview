import { useEffect, useMemo, useState } from "react"
import htmlQuestions from "./data/html.json"
import cssQuestions from "./data/css.json"
import javascriptQuestions from "./data/javascript.json"
import reactQuestions from "./data/react.json"
import typescriptQuestions from "./data/typescript.json"
import webApiQuestions from "./data/web-api.json"
import gitQuestions from "./data/git.json"
import "./App.css"

const banks = {
  HTML: htmlQuestions,
  CSS: cssQuestions,
  JavaScript: javascriptQuestions,
  React: reactQuestions,
  TypeScript: typescriptQuestions,
  "Web/API": webApiQuestions,
  Git: gitQuestions,
}

const allQuestions = Object.values(banks).flat()
const storageKey = "frontend-interview-progress-v2"

const rankLevels = [
  { name: "Trainee", min: 0, next: 1000 },
  { name: "Junior", min: 1000, next: 5000 },
  { name: "Middle", min: 5000, next: 15000 },
  { name: "Senior", min: 15000, next: null },
]

function getRank(xp) {
  return [...rankLevels]
    .reverse()
    .find((rank) => xp >= rank.min)
}

function shuffle(items) {
  const result = [...items]

  for (let index = result.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[randomIndex]] = [
      result[randomIndex],
      result[index],
    ]
  }

  return result
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)]
}

function prepareQuestion(question) {
  const correctAnswer = randomItem(question.correctAnswers)
  const wrongAnswers = shuffle(question.wrongAnswers).slice(0, 3)

  return {
    ...question,
    displayedQuestion: randomItem(question.questionVariants),
    options: shuffle([
      { text: correctAnswer, correct: true },
      ...wrongAnswers.map((text) => ({
        text,
        correct: false,
      })),
    ]),
  }
}

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      className="theme-toggle"
      onClick={onToggle}
      aria-label="Змінити тему"
    >
      {theme === "dark" ? "Світла тема" : "Темна тема"}
    </button>
  )
}

function App() {
  const [screen, setScreen] = useState("menu")
  const [category, setCategory] = useState("Усі теми")
  const [difficulty, setDifficulty] = useState("Усі рівні")
  const [mode, setMode] = useState("learn")
  const [amount, setAmount] = useState(10)
  const [quiz, setQuiz] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState(null)
  const [score, setScore] = useState(0)
  const [sessionXp, setSessionXp] = useState(0)
  const [sessionAnswers, setSessionAnswers] = useState([])
  const [message, setMessage] = useState("")
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("frontend-theme")

    if (savedTheme) return savedTheme

    return window.matchMedia("(prefers-color-scheme: light)")
      .matches
      ? "light"
      : "dark"
  })
  const [progressData, setProgressData] = useState(() => {
    return JSON.parse(localStorage.getItem(storageKey) || "{}")
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem("frontend-theme", theme)
  }, [theme])

  function toggleTheme() {
    setTheme((currentTheme) =>
      currentTheme === "dark" ? "light" : "dark"
    )
  }

  const statistics = useMemo(() => {
    const entries = Object.values(progressData)

    return {
      total: allQuestions.length,
      seen: entries.filter((item) => item.seen > 0).length,
      mastered: entries.filter((item) => item.mastered).length,
      mistakes: entries.filter(
        (item) => item.wrong > 0 && !item.mastered
      ).length,
    }
  }, [progressData])

  const totalXp = Object.values(progressData).reduce(
    (sum, item) => sum + (item.xp || 0),
    0
  )

  const currentRank = getRank(totalXp)

  const rankProgress = currentRank.next
    ? Math.min(
        100,
        ((totalXp - currentRank.min) /
          (currentRank.next - currentRank.min)) *
          100
      )
    : 100

  const xpToNext = currentRank.next
    ? currentRank.next - totalXp
    : 0

  function getSourceQuestions() {
    let source =
      category === "Усі теми"
        ? allQuestions
        : banks[category]

    if (difficulty !== "Усі рівні") {
      source = source.filter(
        (question) => question.difficulty === difficulty
      )
    }

    if (mode === "mistakes") {
      return source.filter((question) => {
        const progress = progressData[question.id]
        return progress?.wrong > 0 && !progress.mastered
      })
    }

    if (mode === "learn") {
      const available = source.filter(
        (question) => !progressData[question.id]?.mastered
      )

      const unseen = available.filter(
        (question) => !progressData[question.id]?.seen
      )

      const difficult = available.filter(
        (question) => progressData[question.id]?.wrong > 0
      )

      const learning = available.filter((question) => {
        const progress = progressData[question.id]
        return progress?.seen && !progress?.wrong
      })

      return [
        ...shuffle(unseen),
        ...shuffle(difficult),
        ...shuffle(learning),
      ]
    }

    return shuffle(source)
  }

  function startQuiz() {
    const source = getSourceQuestions()

    if (source.length === 0) {
      setMessage(
        mode === "mistakes"
          ? "У цій категорії поки немає помилок."
          : "Усі доступні питання вже засвоєні."
      )
      return
    }

    const count =
      amount === "all"
        ? source.length
        : Math.min(amount, source.length)

    setQuiz(source.slice(0, count).map(prepareQuestion))
    setCurrentIndex(0)
    setSelectedOption(null)
    setScore(0)
    setSessionXp(0)
    setSessionAnswers([])
    setMessage("")
    setScreen("quiz")
  }

  function selectAnswer(option) {
    if (selectedOption) return

    const question = quiz[currentIndex]
    const previous = progressData[question.id] || {
      seen: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      mastered: false,
    }

    const nextStreak = option.correct
      ? previous.streak + 1
      : 0

    const willMaster =
      option.correct && nextStreak >= 3

    const firstSeenXp = previous.seen === 0 ? 3 : 0

    const correctXp =
      option.correct && previous.correct < 3 ? 10 : 0

    const masteryXp =
      willMaster && !previous.masteryRewarded ? 20 : 0

    const xpGain = firstSeenXp + correctXp + masteryXp

    const updatedQuestionProgress = {
      seen: previous.seen + 1,
      correct: previous.correct + (option.correct ? 1 : 0),
      wrong: previous.wrong + (option.correct ? 0 : 1),
      streak: nextStreak,
      mastered: willMaster,
      masteryRewarded:
        previous.masteryRewarded || willMaster,
      xp: (previous.xp || 0) + xpGain,
      lastAnswered: Date.now(),
    }

    const updatedProgress = {
      ...progressData,
      [question.id]: updatedQuestionProgress,
    }

    setProgressData(updatedProgress)
    localStorage.setItem(
      storageKey,
      JSON.stringify(updatedProgress)
    )

    setSelectedOption(option)
    setSessionXp((currentXp) => currentXp + xpGain)

    if (option.correct) {
      setScore((currentScore) => currentScore + 1)
    }

    setSessionAnswers((answers) => [
      ...answers,
      {
        id: question.id,
        category: question.category,
        question: question.displayedQuestion,
        correct: option.correct,
        explanation: question.explanation,
      },
    ])
  }

  function nextQuestion() {
    if (currentIndex === quiz.length - 1) {
      setScreen("results")
      return
    }

    setCurrentIndex((index) => index + 1)
    setSelectedOption(null)
  }

  function resetProgress() {
    const confirmed = window.confirm(
      "Повністю видалити прогрес навчання?"
    )

    if (!confirmed) return

    localStorage.removeItem(storageKey)
    setProgressData({})
    setMessage("Прогрес очищено.")
  }

  if (screen === "menu") {
    return (
      <main className="app-shell">
        <ThemeToggle
          theme={theme}
          onToggle={toggleTheme}
        />
        <section className="menu-panel">
          <p className="eyebrow">
            Frontend Interview Trainer
          </p>

          <h1>Підготовка до співбесіди</h1>

          <p className="subtitle">
            Питання змінюються, а тема вважається засвоєною
            після трьох правильних відповідей поспіль.
          </p>

          <div className="level-card">
            <div className="level-header">
              <div>
                <span>Твій рівень</span>
                <strong>{currentRank.name}</strong>
              </div>
              <b>{totalXp} XP</b>
            </div>

            <div className="level-progress">
              <div style={{ width: `${rankProgress}%` }} />
            </div>

            <small>
              {currentRank.next
                ? `До рівня ${
                    rankLevels[
                      rankLevels.indexOf(currentRank) + 1
                    ].name
                  }: ${xpToNext} XP`
                : "Досягнуто максимальний рівень"}
            </small>
          </div>

          <div className="stats-grid">
            <div>
              <strong>{statistics.total}</strong>
              <span>Усього</span>
            </div>
            <div>
              <strong>{statistics.seen}</strong>
              <span>Переглянуто</span>
            </div>
            <div>
              <strong>{statistics.mastered}</strong>
              <span>Засвоєно</span>
            </div>
            <div>
              <strong>{statistics.mistakes}</strong>
              <span>Помилки</span>
            </div>
          </div>

          <div className="mode-switch">
            <button
              className={mode === "learn" ? "active" : ""}
              onClick={() => setMode("learn")}
            >
              Навчання
            </button>

            <button
              className={mode === "mistakes" ? "active" : ""}
              onClick={() => setMode("mistakes")}
            >
              Мої помилки
            </button>

            <button
              className={mode === "all" ? "active" : ""}
              onClick={() => setMode("all")}
            >
              Усі питання
            </button>
          </div>

          <div className="settings">
            <label>
              Тема
              <select
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value)
                }
              >
                <option>Усі теми</option>
                {Object.keys(banks).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>

            <label>
              Рівень
              <select
                value={difficulty}
                onChange={(event) =>
                  setDifficulty(event.target.value)
                }
              >
                <option>Усі рівні</option>
                <option>Junior</option>
                <option>Middle</option>
                <option>Senior</option>
              </select>
            </label>

            <label>
              Кількість
              <select
                value={amount}
                onChange={(event) =>
                  setAmount(
                    event.target.value === "all"
                      ? "all"
                      : Number(event.target.value)
                  )
                }
              >
                <option value={5}>5 питань</option>
                <option value={10}>10 питань</option>
                <option value={20}>20 питань</option>
                <option value={50}>50 питань</option>
                <option value="all">Усі доступні</option>
              </select>
            </label>
          </div>

          {message && <p className="menu-message">{message}</p>}

          <div className="menu-actions">
            <button
              className="primary-button"
              onClick={startQuiz}
            >
              Почати тест
            </button>

            <button
              className="secondary-button"
              onClick={resetProgress}
            >
              Очистити прогрес
            </button>
          </div>
        </section>
      </main>
    )
  }

  if (screen === "results") {
    const percent = Math.round(
      (score / quiz.length) * 100
    )

    const mistakes = sessionAnswers.filter(
      (answer) => !answer.correct
    )

    return (
      <main className="app-shell">
        <ThemeToggle
          theme={theme}
          onToggle={toggleTheme}
        />
        <section className="result-panel">
          <p className="eyebrow">Результат</p>
          <h1>{percent}%</h1>

          <p>
            Правильних відповідей: {score} із {quiz.length}
          </p>

          <p className="session-xp">
            Зароблено за тест: +{sessionXp} XP
          </p>

          {mistakes.length > 0 && (
            <div className="mistakes-summary">
              <h2>Помилки цього тесту</h2>

              {mistakes.map((item) => (
                <div key={item.id}>
                  <strong>{item.category}</strong>
                  <p>{item.question}</p>
                  <small>{item.explanation}</small>
                </div>
              ))}
            </div>
          )}

          <div className="result-actions">
            <button
              className="primary-button"
              onClick={startQuiz}
            >
              Пройти ще раз
            </button>

            <button
              className="secondary-button"
              onClick={() => setScreen("menu")}
            >
              До меню
            </button>
          </div>
        </section>
      </main>
    )
  }

  const currentQuestion = quiz[currentIndex]
  const progress =
    ((currentIndex + 1) / quiz.length) * 100

  return (
    <main className="app-shell">
        <ThemeToggle
          theme={theme}
          onToggle={toggleTheme}
        />
      <section className="quiz-panel">
        <header className="quiz-header">
          <div>
            <span>{currentQuestion.category}</span>
            <span>{currentQuestion.difficulty}</span>
          </div>

          <strong>
            {currentIndex + 1} / {quiz.length}
          </strong>
        </header>

        <div className="progress-track">
          <div style={{ width: `${progress}%` }} />
        </div>

        <h2>{currentQuestion.displayedQuestion}</h2>

        <div className="answers">
          {currentQuestion.options.map((option, index) => {
            let className = "answer-button"

            if (selectedOption) {
              if (option.correct) {
                className += " correct"
              } else if (selectedOption === option) {
                className += " wrong"
              }
            }

            return (
              <button
                key={`${option.text}-${index}`}
                className={className}
                onClick={() => selectAnswer(option)}
                disabled={Boolean(selectedOption)}
              >
                <span>
                  {String.fromCharCode(1040 + index)}
                </span>
                {option.text}
              </button>
            )
          })}
        </div>

        {selectedOption && (
          <div className="explanation">
            <strong>
              {selectedOption.correct
                ? "Правильно"
                : "Неправильно"}
            </strong>

            <p>{currentQuestion.explanation}</p>

            <details>
              <summary>
                Як відповісти усно
              </summary>
              <p>{currentQuestion.interviewAnswer}</p>
            </details>

            <button
              className="primary-button"
              onClick={nextQuestion}
            >
              {currentIndex === quiz.length - 1
                ? "Показати результат"
                : "Наступне питання"}
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

export default App


