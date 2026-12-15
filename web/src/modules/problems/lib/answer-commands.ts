/** The commands to install the latest verifier and check an answer locally. */
export function answerCommands(file: string) {
  return {
    install: "python -m pip install --upgrade totum",
    check: `totum --no-sorry --proofs proofs.json ${file}`,
    certificate: "python -m totum.certificates proofs.json",
  };
}
