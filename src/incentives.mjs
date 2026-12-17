export function normalizedReleaseShares(rules) {
  const weights = rules.map(rule => Math.max(0, Number(rule.share) || 0));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return total ? weights.map(weight => weight / total * 100) : weights;
}

export function calculateIncentiveTranches({
  contractValue, rate, collected, delivered, userId, leadId,
  rules, released = {}, releaseDate
}) {
  const contract = Number(contractValue), commissionRate = Number(rate);
  if (!Number.isFinite(contract) || contract <= 0 ||
      !Number.isFinite(commissionRate) || commissionRate <= 0 || !rules.length) return [];

  const shares = normalizedReleaseShares(rules);
  const lastWeightedIndex = shares.findLastIndex ? shares.findLastIndex(share => share > 0) :
    shares.map(share => share > 0).lastIndexOf(true);
  if (lastWeightedIndex < 0) return [];

  const incentive = contract * commissionRate / 100;
  const collectionFraction = Math.max(0, Number(collected) || 0) / contract;
  const eligible = {
    won: true,
    c50: collectionFraction >= 0.5,
    c100: collectionFraction >= 0.999,
    delivered: !!delivered
  };
  let allocated = 0;

  return rules.map((rule, index) => {
    const amount = index === lastWeightedIndex
      ? incentive - allocated
      : incentive * shares[index] / 100;
    allocated += amount;
    const key = `${userId}|${leadId}|${index}`;
    const rel = released[key];
    const ok = !!eligible[rule.cond];
    return {
      key,
      stage: rule.name,
      amt: amount,
      sharePct: shares[index],
      ok,
      rel,
      scheduleDate: ok && !rel ? releaseDate : null
    };
  });
}
