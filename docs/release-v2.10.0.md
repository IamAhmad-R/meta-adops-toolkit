# Meta AdOps Toolkit v2.10.0

## Budget Calculator

**More statuses.** Totals now include active, in review, processing and scheduled budgets for ABO and CBO. Earlier versions counted active budgets only, so the total can be higher than before. A table shows the budget in each status, including active on its own.

**Spend.** Daily budgets show the amount spent and left today, in the ad account's time zone. Lifetime budgets show the amount spent so far and left. Spend also appears per campaign and in the CSV export. If Meta does not return spend, the page says Unavailable instead of zero. Meta can spend above a daily budget on some days.

**Only selected rows.** Tick campaigns or ad sets in Ads Manager and open the calculator to calculate just those. The heading names the scope, and **Calculate** switches between the whole account and the selection. An ad set in a CBO campaign has no budget of its own, so the whole campaign budget is counted with a note. Paused rows are listed with the reason they were left out.

The calculator only reads from Meta. It never changes a campaign or budget.

## Verification

Automated checks run on simulated Meta responses. Compare the first result with Ads Manager for your account.

To update, open **Settings → Updates → Update now**, or download the ZIP and load it unpacked. Refresh open Meta tabs afterwards.
