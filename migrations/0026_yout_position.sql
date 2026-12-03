-- /yout playlists: a video's place in the playlist it was queued from, so the library can play it back in order.
alter table yout_library add column position integer;
