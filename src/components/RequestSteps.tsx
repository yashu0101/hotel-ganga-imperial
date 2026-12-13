import { REQUEST_COPY, replyPromise } from "@/lib/request-copy";

/**
 * Home page: how a request becomes a stay (a real sequence, so the steps are numbered) and the one full statement of
 * what a request is not. The team section follows it on the same band.
 */
export default function RequestSteps({ responseTime }: { responseTime: string }) {
  const reply = replyPromise(responseTime);
  return (
    <section className="section steps section-band" id="how-it-works" aria-labelledby="steps-heading">
      <div className="wrap">
        <div className="section-head">
          <h2 id="steps-heading">How a request works</h2>
          <p>
            {REQUEST_COPY.notHeld}
            {reply && " " + reply + "."}
          </p>
        </div>
        <ol className="step-list">
          {REQUEST_COPY.steps.map(step => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
