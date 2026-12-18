import { useEffect, useMemo, useRef, useState } from 'react'

const KEY = 'mitsuketa-kanji-cards'
const HIRA = /^[ぁ-ゖー]+$/
const kata2hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
const EMPTY = { kanji: '', reading: '', meaning: '', place: '' }
const SAMPLES = [
  ['出口', 'でぐち', 'exit', '駅'],
  ['禁煙', 'きんえん', 'no smoking', 'レストラン'],
  ['薬局', 'やっきょく', 'pharmacy', '街'],
  ['割引', 'わりびき', 'discount', 'スーパー'],
]

function loadCards() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}

function validate({ kanji, reading, meaning, place }) {
  if (!kanji) return '漢字を入力してください。'
  if (kanji.length > 10) return '漢字は10文字までです。'
  if (!reading) return '読みを入力してください。'
  if (!HIRA.test(reading)) return '読みはひらがなだけで入力してください。'
  if (meaning.length > 50) return '意味は50文字までです。'
  if (place.length > 20) return '見かけた場所は20文字までです。'
  return ''
}

export default function App() {
  const [cards, setCards] = useState(loadCards)
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('all')
  const [currentId, setCurrentId] = useState(null)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState(null) // null | 'empty' | true | false
  const [pendingDelete, setPendingDelete] = useState(null)
  const formRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cards))
    } catch {
      /* ignore */
    }
  }, [cards])

  const pool = useMemo(
    () => cards.filter((c) => mode === 'all' || c.asked > c.correct),
    [cards, mode]
  )
  const current = cards.find((c) => c.id === currentId)
  const locked = result === true || result === false

  const next = () => {
    setAnswer('')
    setResult(null)
    if (!pool.length) return setCurrentId(null)
    let c
    let n = 0
    do {
      c = pool[Math.floor(Math.random() * pool.length)]
      n++
    } while (pool.length > 1 && c.id === currentId && n < 20)
    setCurrentId(c.id)
  }

  useEffect(() => {
    if (result === null && !pool.some((c) => c.id === currentId)) next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, currentId, result])

  const changeMode = (m) => {
    setMode(m)
    setCurrentId(null)
    setAnswer('')
    setResult(null)
  }

  const setField = (name) => (e) => setForm({ ...form, [name]: e.target.value })

  const resetForm = () => {
    setForm(EMPTY)
    setEditId(null)
    setError('')
  }

  const saveCard = () => {
    const f = {
      kanji: form.kanji.trim(),
      reading: kata2hira(form.reading.trim()),
      meaning: form.meaning.trim(),
      place: form.place.trim(),
    }
    const msg = validate(f)
    setError(msg)
    if (msg) return
    if (editId) setCards((cs) => cs.map((c) => (c.id === editId ? { ...c, ...f } : c)))
    else setCards((cs) => [...cs, { id: newId(), ...f, asked: 0, correct: 0 }])
    resetForm()
  }

  const startEdit = (c) => {
    setEditId(c.id)
    setForm({ kanji: c.kanji, reading: c.reading, meaning: c.meaning, place: c.place })
    setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const removeCard = (id) => {
    if (pendingDelete !== id) return setPendingDelete(id)
    setCards((cs) => cs.filter((c) => c.id !== id))
    setPendingDelete(null)
    if (editId === id) resetForm()
    if (currentId === id) setResult(null)
  }

  const addSamples = () =>
    setCards(SAMPLES.map(([kanji, reading, meaning, place]) => ({ id: newId(), kanji, reading, meaning, place, asked: 0, correct: 0 })))

  const submit = () => {
    if (!current || locked) return
    const a = kata2hira(answer.trim())
    if (!a) return setResult('empty')
    const ok = a === current.reading
    setCards((cs) =>
      cs.map((c) => (c.id === current.id ? { ...c, asked: c.asked + 1, correct: c.correct + (ok ? 1 : 0) } : c))
    )
    setResult(ok)
  }

  const asked = cards.reduce((s, c) => s + c.asked, 0)
  const correct = cards.reduce((s, c) => s + c.correct, 0)

  return (
    <>
      <header>
        <h1>みつけた漢字クイズ</h1>
        <p>街で見かけた読めない漢字を登録して、クイズで覚えよう。</p>
      </header>
      <main>
        <section ref={formRef} aria-labelledby="h-add">
          <h2 id="h-add">{editId ? '漢字カードを編集する' : '漢字を登録する'}</h2>
          <div className="grid">
            <label>漢字（10文字まで）
              <input value={form.kanji} onChange={setField('kanji')} maxLength={10} placeholder="出口" autoComplete="off" />
            </label>
            <label>読み（ひらがな）
              <input value={form.reading} onChange={setField('reading')} placeholder="でぐち" autoComplete="off" />
            </label>
            <label>意味（50文字まで）
              <input value={form.meaning} onChange={setField('meaning')} maxLength={50} placeholder="exit" autoComplete="off" />
            </label>
            <label>見かけた場所（20文字まで）
              <input value={form.place} onChange={setField('place')} maxLength={20} placeholder="駅" autoComplete="off" />
            </label>
          </div>
          <p className="err" role="alert">{error}</p>
          <div className="row">
            <button onClick={saveCard}>{editId ? '保存' : '登録'}</button>
            {editId && <button className="sub" onClick={resetForm}>キャンセル</button>}
          </div>
        </section>

        <section aria-labelledby="h-quiz">
          <h2 id="h-quiz">クイズ</h2>
          <div className="stats">
            <span>出題 <b>{asked}</b></span>
            <span>正解 <b>{correct}</b></span>
            <span>正解率 <b>{asked ? `${Math.round((correct / asked) * 100)}%` : '-'}</b></span>
          </div>
          <div className="seg" role="group" aria-label="出題の範囲">
            <button aria-pressed={mode === 'all'} onClick={() => changeMode('all')}>すべて</button>
            <button aria-pressed={mode === 'wrong'} onClick={() => changeMode('wrong')}>間違えたものだけ</button>
          </div>
          {!cards.length ? (
            <p className="empty">クイズは、漢字を1つ登録すると始められます。</p>
          ) : !current ? (
            <p className="empty">
              {mode === 'wrong' ? '間違えた漢字はありません。「すべて」に切り替えて続けましょう。' : '出題できる漢字がありません。'}
            </p>
          ) : (
            <>
              <div className="sign" aria-label="出題の漢字">{current.kanji}</div>
              <label style={{ marginTop: 12 }}>この漢字の読みを、ひらがなで入力
                <input
                  autoFocus
                  value={answer}
                  disabled={locked}
                  autoComplete="off"
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit()}
                />
              </label>
              <div className={`result ${result === true ? 'ok' : 'ng'}`} aria-live="polite">
                {result === 'empty' && '読みを入力してください。'}
                {result === true && `正解！ ${current.kanji}（${current.reading}）${current.meaning ? ` = ${current.meaning}` : ''}`}
                {result === false && `不正解。正しい読みは「${current.reading}」${current.meaning ? `（${current.meaning}）` : ''}です。`}
              </div>
              <div className="row">
                {locked ? <button className="sub" autoFocus onClick={next}>次の問題</button> : <button onClick={submit}>答える</button>}
              </div>
            </>
          )}
        </section>

        <section aria-labelledby="h-list">
          <h2 id="h-list">漢字カードの一覧</h2>
          {!cards.length ? (
            <>
              <p className="empty">まだ漢字カードがありません。上の欄から、見かけた漢字を登録しましょう。</p>
              <button className="sub small" style={{ marginTop: 10 }} onClick={addSamples}>サンプルを入れる</button>
            </>
          ) : (
            <ul>
              {[...cards].reverse().map((c) => (
                <li key={c.id}>
                  <div className="k">{c.kanji}</div>
                  <div className="info">
                    <div>{c.reading}{c.meaning ? `　${c.meaning}` : ''}</div>
                    <small>{c.place ? `${c.place} ・ ` : ''}正解 {c.correct} / 出題 {c.asked}</small>
                  </div>
                  <button className="sub small" onClick={() => startEdit(c)}>編集</button>
                  <button className={`small ${pendingDelete === c.id ? 'danger' : 'sub'}`} onClick={() => removeCard(c.id)}>
                    {pendingDelete === c.id ? '本当に削除' : '削除'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}
