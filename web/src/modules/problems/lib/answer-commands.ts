/** The totum install line: the PyPI release the judges run (`totumVersion` from GET /api/catalog/site). */
export function getTotumInstall(totumVersion: string): string {
  return `pip install totum==${totumVersion}`;
}

/** The commands that check an answer locally, the same ones the Action runs. */
export function answerCommands(id: string, totumVersion: string) {
  return {
    install: getTotumInstall(totumVersion),
    check: `totum --no-sorry --proofs proofs.json problems/${id}/problem.totum.py`,
    certificate: "python -m totum.certificates proofs.json",
  };
}
