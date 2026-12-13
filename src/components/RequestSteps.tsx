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
        {/* The step number is a CSS counter, as before: screen readers read it with the step. */}
        <ol className="grid list-none gap-6 [counter-reset:step] md:grid-cols-3">
          {REQUEST_COPY.steps.map(step => (
            <li
              key={step.title}
              className="border-t-2 border-brand pt-4 [counter-increment:step] before:mb-3 before:block before:font-heading before:text-3xl before:leading-none before:text-brand before:content-[counter(step)]"
            >
              <h3 className="mb-2">{step.title}</h3>
              <p className="m-0 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
