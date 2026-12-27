import { FIELDS } from '../data/edits.js';
import { dayLabel } from '../data/stats.js';

const labelOf = (field, value) => {
  if (value === null || value === undefined || value === '') return '';
  return field.type === 'choice' ? field.options.find((o) => o.value === value)?.label ?? '' : String(value);
};

const EMPTY_TOPICS = Array.from({ length: 5 }, () => ({ name: '', count: '' }));

export default function Editor({ stats, assistant, automaticProfile, topics, edits, errors, hidden, disabled, onEdit, onToggle, onReset }) {
  const calculated = (key) => (key === 'profile' ? automaticProfile : stats?.[key]);
  const toggle = (key, name) => (
    <label className="show"><input type="checkbox" checked={!hidden.has(key)} onChange={() => onToggle(key)} aria-label={`Mostrar ${name}`} /> Mostrar</label>
  );
  const editTopic = (i, change) => onEdit('topics', edits.topics.map((row, n) => (n === i ? { ...row, ...change } : row)));
  const startTopics = () => {
    const visible = topics.filter((t) => !hidden.has(`topic:${t.id}`)).slice(0, 5).map((t) => ({ name: t.name, count: String(t.count) }));
    onEdit('topics', [...visible, ...EMPTY_TOPICS].slice(0, 5));
  };

  return (
    <fieldset className="plain" disabled={disabled}>
      <p>Lo que escribas manda sobre lo calculado. Lo que no esté marcado como «Mostrar» no sale en la vista previa ni en el vídeo.</p>
      <div className="fields">
        {FIELDS.filter((f) => !f.only || f.only.includes(assistant)).map((field) => {
          const { key, label, type } = field;
          const value = edits[key] ?? '';
          const error = errors[key];
          const shared = { id: `f-${key}`, value, onChange: (e) => onEdit(key, e.target.value), 'aria-invalid': Boolean(error), 'aria-describedby': error ? `e-${key}` : undefined };
          const base = labelOf(field, calculated(key));
          return (
            <div className="field" key={key}>
              <label htmlFor={`f-${key}`}>{label}</label>
              {type === 'choice' ? (
                <select {...shared}>
                  <option value="">{base ? `${base} (calculado)` : 'Sin dato'}</option>
                  {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input {...shared} type="text" inputMode={type === 'int' ? 'numeric' : 'text'} maxLength={type === 'int' ? 9 : 200} placeholder={base || 'Sin dato'} autoComplete="off" />
              )}
              {toggle(key, label)}
              {/* Solo aparece cuando hay algo que restablecer; si no, un hueco invisible mantiene las columnas. */}
              {value === ''
                ? <button type="button" className="link spacer" disabled aria-hidden="true">Restablecer</button>
                : <button type="button" className="link" onClick={() => onEdit(key, '')} aria-label={`Restablecer ${label}`}>Restablecer</button>}
              {error && <p className="field-error" id={`e-${key}`}>{error} No se aplica hasta que lo corrijas.</p>}
            </div>
          );
        })}
        {stats && (
          <div className="field">
            <label htmlFor="f-dataUntil">Fecha del último mensaje</label>
            <output id="f-dataUntil">{dayLabel(stats.lastDay)}</output>
            {toggle('dataUntil', 'la fecha del último mensaje')}
            {/* No se edita: el hueco invisible deja la casilla en la misma columna que las demás. */}
            <button type="button" className="link spacer" disabled aria-hidden="true">Restablecer</button>
          </div>
        )}
      </div>

      <div className="topics">
        <h3>Temas</h3>
        {toggle('topics', 'los temas')}
        {!edits.topics && (topics.length
          ? <ul>{topics.map((t) => <li key={t.id}><label><input type="checkbox" checked={!hidden.has(`topic:${t.id}`)} onChange={() => onToggle(`topic:${t.id}`)} /> {t.name} ({t.count})</label></li>)}</ul>
          : <p>{stats ? 'No hay coincidencias suficientes, así que se omite la tarjeta.' : 'Sin dato.'}</p>)}
        {edits.topics && edits.topics.map((row, i) => (
          <div className="topic-row" key={i}>
            <input aria-label={`Nombre del tema ${i + 1}`} placeholder={`Tema ${i + 1}`} value={row.name} maxLength={60} onChange={(e) => editTopic(i, { name: e.target.value })} />
            <input aria-label={`Mensajes del tema ${i + 1}`} placeholder="Mensajes" value={row.count} inputMode="numeric" maxLength={7} onChange={(e) => editTopic(i, { count: e.target.value })} />
          </div>
        ))}
        {errors.topics && <p className="field-error">{errors.topics} No se aplica hasta que lo corrijas.</p>}
        <button type="button" onClick={() => (edits.topics ? onEdit('topics', null) : startTopics())}>{edits.topics ? 'Volver a los temas calculados' : 'Editar temas a mano'}</button>
      </div>
      <button type="button" onClick={onReset}>Restablecer todas las ediciones</button>
    </fieldset>
  );
}
