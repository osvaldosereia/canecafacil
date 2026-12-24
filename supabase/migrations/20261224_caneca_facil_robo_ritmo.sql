-- Ritmo acelerado por um tempo: o relógio bate a cada 20 minutos e a função decide se já é hora.
alter table public.caneca_facil_robo_ajustes add column if not exists acelerado_ate timestamptz;
select cron.alter_job(jobid, schedule := '11,31,51 * * * *') from cron.job where jobname = 'caneca-facil-robo-v1';
