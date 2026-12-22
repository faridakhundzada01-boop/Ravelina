import { Choice } from './Fields'
import { terms, type Controls } from './model'
import { occasionReview, other } from './occasion'

export function OccasionField({look,set,t}:Controls) {
  const result=occasionReview(look,t)
  return <div className="destination">
    <Choice label={t('Tədbir / Məkan','Occasion')} choices={terms(t).occasions}
      value={look.occasion} select={occasion=>set({occasion})}/>
    {look.occasion===other && <>
      <label className="entry">{t('Hara gedirsən?', 'Where are you going?')}
        <input autoComplete="off" placeholder={t('Məsələn, açıq havada toy','e.g. outdoor wedding')}
          maxLength={180} value={look.context??''} onChange={e=>set({context:e.target.value})}/>
      </label>
      <small aria-live="polite">{result.text} · {result.score}/100</small>
    </>}
  </div>
}
