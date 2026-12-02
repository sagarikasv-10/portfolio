import { MoonHeader } from "@/components/MoonHeader";
import { BEYOND } from "@/content/site";
import { WorkCard } from "./WorkCard";

/** Beyond the Brief: personal projects, rendered with the exact same card as Selected Work. */
export function BeyondSection() {
  return (
    <section id={BEYOND.id} aria-labelledby="beyond-title" className="w-full scroll-mt-24 bg-paper">
      <div className="mx-auto w-full max-w-7xl px-6 pb-12 pt-6 lg:px-12 lg:pt-10">
        <MoonHeader id="beyond-title" title={BEYOND.title} compact />
        <div className="mx-auto grid max-w-md grid-cols-1 gap-8">
          {BEYOND.items.map((item) => (
            <WorkCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
