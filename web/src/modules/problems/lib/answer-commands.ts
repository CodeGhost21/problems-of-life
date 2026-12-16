/**
 * The pip command for the totum release the judges pin (verifier/totum-version.txt, served as the catalog's
 * totumVersion). Another release can pass an answer the judges fail. Without the version (not loaded yet)
 * it installs the latest release.
 */
export function totumInstall(totumVersion?: string | null): string {
  const version = totumVersion?.trim();
  return version ? `python -m pip install totum==${version}` : "python -m pip install --upgrade totum";
}

/** The commands to install the pinned verifier and check an answer locally. */
export function answerCommands(file: string, totumVersion?: string | null) {
  return {
    install: totumInstall(totumVersion),
    check: `totum --no-sorry --proofs proofs.json ${file}`,
    certificate: "python -m totum.certificates proofs.json",
  };
}
