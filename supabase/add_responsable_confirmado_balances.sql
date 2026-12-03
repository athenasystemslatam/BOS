-- Un balance nuevo hereda el responsable del balance del año anterior del
-- mismo cliente (pedido de Giuliana, 03-dic-2026), pero queda marcado como
-- "sin confirmar" hasta que alguien lo revise y lo confirme o lo cambie —
-- balances se reevalúa cada año, el responsable puede no ser el mismo.
-- Default true: los balances que ya existen no tienen nada para confirmar.
alter table balances
  add column if not exists responsable_confirmado boolean not null default true;
