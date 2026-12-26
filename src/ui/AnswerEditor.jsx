import { ANSWER_FIELDS, MAX_ANSWER_TOPICS, MAX_TOPIC_LENGTH } from '../data/prompt.js';

export default function AnswerEditor({ answer, disabled, onChange }) {
  const setTopic = (i, value) => {
    const topics = Array.from({ length: MAX_ANSWER_TOPICS }, (_, n) => answer.topics[n] ?? '');
    topics[i] = value;
    onChange({ ...answer, topics });
  };
  return (
    <fieldset className="card" disabled={disabled}>
      <h2>Revisa y corrige</h2>
      <p>Quita lo que no quieras que vea todo el mundo. Si dejas un campo vacío, no sale en el vídeo.</p>
      {ANSWER_FIELDS.map(({ key, label, max }) => (
        <label className="stack" key={key}>{label}
          {max > 60
            ? <textarea rows={2} maxLength={max} value={answer[key]} onChange={(e) => onChange({ ...answer, [key]: e.target.value })} />
            : <input type="text" maxLength={max} value={answer[key]} onChange={(e) => onChange({ ...answer, [key]: e.target.value })} />}
        </label>
      ))}
      <h3>Temas, del más al menos frecuente</h3>
      <div className="topic-list">
        {Array.from({ length: MAX_ANSWER_TOPICS }, (_, i) => (
          <input key={i} type="text" aria-label={`Tema ${i + 1}`} placeholder={`Tema ${i + 1}`} maxLength={MAX_TOPIC_LENGTH} value={answer.topics[i] ?? ''} onChange={(e) => setTopic(i, e.target.value)} />
        ))}
      </div>
    </fieldset>
  );
}
