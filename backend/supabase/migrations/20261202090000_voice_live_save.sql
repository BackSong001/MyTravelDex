begin;

create function public.voice_live_save(record_key uuid, clip_key uuid, expected_version timestamptz, review text)
returns text language plpgsql security definer set search_path='' as $$
declare trip public.travel_records; note private.voice_notes;
begin
  if review is null or length(trim(review)) not between 1 and 5000 then
    raise exception 'Invalid transcript' using errcode='22023';
  end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  select * into trip from public.travel_records where id=record_key and owner_id=auth.uid() for update;
  if not found then raise exception 'Draft unavailable' using errcode='PT404'; end if;
  select * into note from private.voice_notes where id=clip_key for update;
  if found then
    if note.owner_id=auth.uid() and note.record_id=record_key and note.state='complete' then return 'complete'; end if;
    raise exception 'Clip unavailable' using errcode='PT409';
  end if;
  if trip.status<>'draft' or trip.visibility<>'private' or trip.updated_at is distinct from expected_version then
    raise exception 'Draft changed' using errcode='PT409';
  end if;
  perform public.voice_prepare(record_key,clip_key);
  update public.travel_records set title=left(trim(review),40),content=trim(review) where id=record_key;
  perform public.finalize_travel_record(record_key);
  update private.voice_notes set state='complete' where id=clip_key;
  return 'complete';
end$$;

revoke all on function public.voice_live_save(uuid,uuid,timestamptz,text) from public,anon;
grant execute on function public.voice_live_save(uuid,uuid,timestamptz,text) to authenticated;
commit;
