import { GRAMMAR } from './content/grammar'
import { Rich } from './ui'

export function Lesson({ n }: { n: number }) {
  const unit = GRAMMAR[n - 1]!
  return (
    <>
      <section lang="de" className="prose">
        {unit.explain.map((line) => (
          <p key={line}>
            <Rich text={line} />
          </p>
        ))}
      </section>
      <h2 className="label">Examples</h2>
      <ul lang="de" className="lines">
        {unit.examples.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  )
}
