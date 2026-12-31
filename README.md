# Gestão de Imóveis

Sistema web para a gestão patrimonial e de aluguéis dos imóveis da família:
cadastro de imóveis, salas, pessoas e contratos; lançamentos mensais de aluguel,
condomínio e IPTU; pagamentos (inclusive repasse de imobiliária com taxa retida);
despesas com rateio; reajustes por índices do Banco Central; cobranças por
WhatsApp e e-mail; geração de contratos e notificações em Word; relatórios de
rendimentos por proprietário.

## Tecnologia

- **Next.js 15** (App Router, Server Actions) hospedado na **Vercel**
- **Supabase** (Postgres, autenticação por e-mail sem senha, Row Level Security)
- APIs públicas: Banco Central (SGS) para índices, ViaCEP/BrasilAPI para CEP e CNPJ, IBGE para municípios

## Perfis de acesso

| Papel | Pode |
|---|---|
| `admin` | tudo, inclusive usuários, cadastros estruturais e exclusões |
| `operador` | lançar aluguéis, pagamentos, despesas, criar contratos e gerar documentos |
| `leitor` | apenas consultar |

O acesso é liberado pela tabela `usuario_autorizado` (tela Administração). Quem
não estiver lá consegue receber o link de login, mas não vê nenhum dado.

## Regras de negócio principais

- **Lançamentos**: gerados por competência (`gerar_lancamentos`) a partir dos
  valores vigentes de cada contrato (`contrato_valor`), com vencimento no dia
  do contrato do mês seguinte. Salas de **uso do proprietário** geram só
  condomínio e IPTU com situação `rateio` (nunca dívida).
- **Valores com vigência**: descontos temporários, acordos e reajustes são
  novas linhas em `contrato_valor`; nada é sobrescrito.
- **Locador × beneficiário**: o contrato guarda o locador formal e quem recebe
  e declara a renda (ex.: contrato em nome de um proprietário, recebido por outro).
- **Imobiliária**: o aluguel é lançado pelo bruto; no pagamento informa-se a taxa
  retida, que vira despesa `TAXA_ADM` do contrato.
- **Reajuste**: acumulado dos 12 meses anteriores ao mês da data-base, pelo
  maior índice do contrato (ou média), sem redução por deflação. Reajustes em
  atraso aparecem em cadeia e podem ser aplicados, comunicados ou dispensados.
- **Atraso**: multa + juros ao mês (compostos, pro rata dia) + correção (`src/lib/reajuste.ts`).

## Configuração

Variáveis de ambiente (Vercel → Settings → Environment Variables):

| Variável | Obrigatória | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | sim | chave pública (publishable) |
| `SUPABASE_SECRET_KEY` | para o cron | chave secreta, usada só pela rotina diária de índices |
| `CRON_SECRET` | para o cron | segredo da rotina `/api/cron/indices` (Vercel Cron) |
| `RESEND_API_KEY` | não | liga o envio automático de e-mail |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | não | ligam o envio automático por WhatsApp Business (Cloud API) |

Sem as chaves de envio, as cobranças abrem o WhatsApp Web (`wa.me`) ou o
programa de e-mail com a mensagem pronta.

No Supabase (Authentication → URL Configuration), cadastre a URL da Vercel em
*Site URL* e `https://SEU-DOMINIO/auth/callback` em *Redirect URLs*.

Endereço de produção: https://meus-imoveis-gestao.vercel.app (projeto `meus-imoveis` na Vercel)

## Banco de dados

As migrações ficam em `supabase/migrations` e são aplicadas em ordem.

O plano gratuito do Supabase pausa o banco com pouco uso. A rotina
`.github/workflows/manter-banco-ativo.yml` faz consultas simples duas vezes por
dia para evitar isso e depende do segredo `SUPABASE_PUBLISHABLE_KEY` no GitHub.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencha as variáveis
npm run dev
npm test                     # testes das regras de cálculo
```
