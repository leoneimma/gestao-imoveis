import { Campo } from "./ui";

/** Codinome (vazio, o sistema monta com a rua e o número) e apelido do imóvel. */
export function CodinomeCampos({ codinome, apelido }: { codinome?: string; apelido?: string | null }) {
  return (
    <>
      <Campo label="Codinome (vazio: o sistema monta)"><input className="input uppercase placeholder:normal-case" name="nome" maxLength={6} pattern="[A-Za-z]{2}[0-9]{4}" title="Duas letras e quatro números, como FA0095" defaultValue={codinome ?? ""} placeholder="ex.: FA0095" /></Campo>
      <Campo label="Apelido (opcional)"><input className="input" name="apelido" defaultValue={apelido ?? ""} placeholder="ex.: Edifício Primavera" /></Campo>
    </>
  );
}
