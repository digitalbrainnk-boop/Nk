// Erreur d'un fournisseur musical (Kie, ou OmniaKey en relais), avec son code quand il y en a un.
export class KieError extends Error {
  constructor(
    message: string,
    public code?: number,
  ) {
    super(message);
  }
}
