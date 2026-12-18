import { formatSigned } from "@/lib/format";
import type { Recommendation } from "@/lib/metrics";
import { Section } from "./Section";

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  return (
    <Section title="Recommandation">
      <p className="font-display text-2xl font-bold leading-snug tracking-tight text-accent">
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
