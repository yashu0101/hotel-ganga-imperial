import { Container, Section, SectionHeader } from "@/components/ui/section";
import { REQUEST_COPY, replyPromise } from "@/lib/request-copy";

/**
 * Home page: how a request becomes a stay (a real sequence, so the steps are numbered) and the one full statement of
 * what a request is not. The team section follows it on the same band.
 */
export default function RequestSteps({ responseTime }: { responseTime: string }) {
  const reply = replyPromise(responseTime);
  return (
    <Section band id="how-it-works" aria-labelledby="steps-heading">
      <Container>
        <SectionHeader>
          <h2 id="steps-heading">How a request works</h2>
          <p>
            {REQUEST_COPY.notHeld}
            {reply && " " + reply + "."}
          </p>
        </SectionHeader>
        {/* The step number is a CSS counter, as before: screen readers read it with the step. The steps rise in order
            and each one's rule draws across as it arrives (motion.css block 7): the rule is a span laid over the
            step's transparent top border, so it can be drawn without moving anything. */}
        <ol data-reveal-group="up" className="grid list-none gap-6 [counter-reset:step] md:grid-cols-3">
          {REQUEST_COPY.steps.map(step => (
            <li
              key={step.title}
              className="group relative border-t-2 border-transparent pt-4 [counter-increment:step] before:mb-3 before:block before:font-heading before:text-3xl before:leading-none before:text-brand before:transition-[translate] before:duration-(--m-hover) before:ease-(--m-ease) before:content-[counter(step)] motion-safe:hover:before:-translate-y-1"
            >
              <span
                aria-hidden="true"
                className="step-rule absolute inset-x-0 -top-0.5 h-0.5 bg-brand transition-colors duration-(--m-hover) ease-(--m-ease) group-hover:bg-champagne"
              />
              <h3 className="mb-2">{step.title}</h3>
              <p className="m-0 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
