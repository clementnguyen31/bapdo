import { formatSigned } from "@/lib/format";
import type { Recommendation } from "@/lib/metrics";
import { Section } from "./Section";

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  return (
    <Section title="Recommandation">
      <p className="text-2xl font-medium leading-snug tracking-tight">
        <span className="mr-3 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-hidden />
        {recommendation.message}
      </p>
      {recommendation.note && <p className="num mt-3 text-sm text-muted">{recommendation.note}</p>}
      {recommendation.avgGain !== null && (
        <p className="num mt-3 text-sm text-muted">
          Gain moyen sur les 3 dernières semaines trackées : {formatSigned(recommendation.avgGain, 2)} kg/sem
          (cible +0,10 à +0,15)
        </p>
      )}
    </Section>
  );
}
