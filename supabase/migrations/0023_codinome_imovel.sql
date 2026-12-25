-- O nome do imóvel passa a ser um codinome único: duas letras da rua e o número do prédio com quatro
-- algarismos (Rua das Flores Amarelas, 95 = FA0095). Sem número na rua, vale 0000. O nome antigo fica em "apelido".
alter table imovel add column if not exists apelido text;

with palavras as (
  select i.id, i.numero,
    array(select p.palavra from regexp_split_to_table(
        upper(translate(i.logradouro, 'áàâãäéêëíïóôõöúüçÁÀÂÃÄÉÊËÍÏÓÔÕÖÚÜÇ', 'aaaaaeeeiioooouucAAAAAEEEIIOOOOUUC')), '[^A-Z]+')
        with ordinality p(palavra, ordem)
      where p.palavra <> '' and p.palavra not in ('DE', 'DA', 'DO', 'DAS', 'DOS', 'E')
        and not (p.ordem = 1 and p.palavra in ('RUA', 'R', 'AVENIDA', 'AV', 'TRAVESSA', 'TV', 'ALAMEDA', 'PRACA', 'ESTRADA', 'RODOVIA', 'LARGO', 'BECO'))
      order by p.ordem) as ruas
  from imovel i
), codigos as (
  select id, case when cardinality(ruas) > 1 then left(ruas[1], 1) || left(ruas[2], 1) else left(ruas[1], 2) end
    || lpad(coalesce(substring(replace(numero, '.', '') from '[0-9]+'), '0'), 4, '0') as codigo
  from palavras
)
update imovel i set apelido = case when i.nome <> c.codigo then i.nome else i.apelido end, nome = c.codigo
from codigos c where c.id = i.id;

-- O índice imovel_nome_unico (0014) já impede codinome repetido.
alter table imovel add constraint imovel_codinome_formato check (nome ~ '^[A-Z]{2}[0-9]{4}$');
comment on column imovel.nome is 'Codinome único: duas letras da rua e o número do prédio com quatro algarismos. Sem número, 0000.';
comment on column imovel.apelido is 'Nome pelo qual a família conhece o imóvel. Opcional e livre.';
