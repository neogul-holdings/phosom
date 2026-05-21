--
-- PostgreSQL database dump
--

\restrict dxMHbZJHlVkAGxjTfeXhbedRnALqah3M7aM42Gk7fTOA3b97TWZouapQQjEYGS7

-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: asset_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asset_categories (
    category_id bigint NOT NULL,
    asset_id bigint NOT NULL
);


--
-- Name: assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assets (
    id bigint NOT NULL,
    creator_id bigint NOT NULL,
    title character varying(100),
    description text,
    image_url character varying(500) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    registered_at timestamp without time zone,
    is_public character varying(20) DEFAULT 'PRIVATE'::character varying NOT NULL,
    file_uuid uuid,
    deleted_at timestamp without time zone,
    like_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_stickers_is_public CHECK (((is_public)::text = ANY ((ARRAY['PUBLIC'::character varying, 'PRIVATE'::character varying])::text[])))
);


--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    id bigint NOT NULL,
    image_url character varying(600) NOT NULL,
    link_url character varying(255),
    priority integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: banners_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.banners_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: banners_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.banners_id_seq OWNED BY public.banners.id;


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id bigint NOT NULL,
    name character varying(50) NOT NULL
);


--
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;


--
-- Name: flyway_schema_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flyway_schema_history (
    installed_rank integer NOT NULL,
    version character varying(50),
    description character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    script character varying(1000) NOT NULL,
    checksum integer,
    installed_by character varying(100) NOT NULL,
    installed_on timestamp without time zone DEFAULT now() NOT NULL,
    execution_time integer NOT NULL,
    success boolean NOT NULL
);


--
-- Name: frame_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.frame_categories (
    frame_id bigint NOT NULL,
    category_id bigint NOT NULL
);


--
-- Name: frames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.frames (
    id bigint NOT NULL,
    creator_id bigint NOT NULL,
    title character varying(100) NOT NULL,
    description text,
    image_url character varying(600),
    recipe_json jsonb,
    price integer DEFAULT 0 NOT NULL,
    is_public character varying(20) DEFAULT 'PRIVATE'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    share_id uuid,
    deleted_at timestamp without time zone,
    like_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_frames_is_public CHECK (((is_public)::text = ANY ((ARRAY['PUBLIC'::character varying, 'LINK_ONLY'::character varying, 'PRIVATE'::character varying])::text[])))
);


--
-- Name: frames_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.frames_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: frames_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.frames_id_seq OWNED BY public.frames.id;


--
-- Name: liked_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.liked_assets (
    user_id bigint NOT NULL,
    asset_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: liked_frames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.liked_frames (
    user_id bigint NOT NULL,
    frame_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    type character varying(20) NOT NULL,
    message text,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_notifications_type CHECK (((type)::text = ANY ((ARRAY['LIKE'::character varying, 'SYSTEM'::character varying, 'EVENT'::character varying])::text[])))
);


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: owned_frames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.owned_frames (
    user_id bigint NOT NULL,
    frame_id bigint NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.photos (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    frame_id bigint NOT NULL,
    image_url character varying(600) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: photos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.photos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: photos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.photos_id_seq OWNED BY public.photos.id;


--
-- Name: point_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.point_history (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    amount integer NOT NULL,
    type character varying(20) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_point_history_type CHECK (((type)::text = ANY ((ARRAY['PURCHASE'::character varying, 'CHARGE'::character varying, 'REWARD'::character varying])::text[])))
);


--
-- Name: point_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.point_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: point_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.point_history_id_seq OWNED BY public.point_history.id;


--
-- Name: reserved_nicknames; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reserved_nicknames (
    nickname character varying(50) NOT NULL,
    reserved_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    release_at timestamp without time zone NOT NULL
);


--
-- Name: stickers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.stickers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: stickers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.stickers_id_seq OWNED BY public.assets.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    email character varying(255),
    nickname character varying(50),
    provider character varying(20),
    provider_id character varying(255),
    image_url character varying(600),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp without time zone,
    point bigint DEFAULT 0 NOT NULL
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: assets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assets ALTER COLUMN id SET DEFAULT nextval('public.stickers_id_seq'::regclass);


--
-- Name: banners id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners ALTER COLUMN id SET DEFAULT nextval('public.banners_id_seq'::regclass);


--
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);


--
-- Name: frames id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frames ALTER COLUMN id SET DEFAULT nextval('public.frames_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: photos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos ALTER COLUMN id SET DEFAULT nextval('public.photos_id_seq'::regclass);


--
-- Name: point_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_history ALTER COLUMN id SET DEFAULT nextval('public.point_history_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: asset_categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.asset_categories (category_id, asset_id) FROM stdin;
\.


--
-- Data for Name: assets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.assets (id, creator_id, title, description, image_url, created_at, registered_at, is_public, file_uuid, deleted_at, like_count) FROM stdin;
\.


--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.banners (id, image_url, link_url, priority, is_active, created_at) FROM stdin;
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.categories (id, name) FROM stdin;
\.


--
-- Data for Name: flyway_schema_history; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) FROM stdin;
1	1	init	SQL	V1__init.sql	-1131929462	phosom_admin	2026-05-20 15:41:05.513475	216	t
2	2	sticker title nullable	SQL	V2__sticker_title_nullable.sql	-2032919581	phosom_admin	2026-05-20 15:41:05.776457	3	t
3	3	rename stickers to assets	SQL	V3__rename_stickers_to_assets.sql	-1865100928	phosom_admin	2026-05-20 15:41:05.792842	36	t
4	4	auth user enhancements	SQL	V4__auth_user_enhancements.sql	-140095863	phosom_admin	2026-05-20 15:41:05.843967	26	t
5	5	add like count	SQL	V5__add_like_count.sql	1226320977	phosom_admin	2026-05-20 15:41:05.88017	5	t
\.


--
-- Data for Name: frame_categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.frame_categories (frame_id, category_id) FROM stdin;
\.


--
-- Data for Name: frames; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.frames (id, creator_id, title, description, image_url, recipe_json, price, is_public, created_at, share_id, deleted_at, like_count) FROM stdin;
\.


--
-- Data for Name: liked_assets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.liked_assets (user_id, asset_id, created_at) FROM stdin;
\.


--
-- Data for Name: liked_frames; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.liked_frames (user_id, frame_id, created_at) FROM stdin;
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notifications (id, user_id, type, message, is_read, created_at) FROM stdin;
\.


--
-- Data for Name: owned_frames; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.owned_frames (user_id, frame_id, created_at) FROM stdin;
\.


--
-- Data for Name: photos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.photos (id, user_id, frame_id, image_url, created_at) FROM stdin;
\.


--
-- Data for Name: point_history; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.point_history (id, user_id, amount, type, created_at) FROM stdin;
\.


--
-- Data for Name: reserved_nicknames; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.reserved_nicknames (nickname, reserved_at, release_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, email, nickname, provider, provider_id, image_url, is_active, created_at, deleted_at, point) FROM stdin;
\.


--
-- Name: banners_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.banners_id_seq', 1, false);


--
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_id_seq', 1, false);


--
-- Name: frames_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.frames_id_seq', 1, false);


--
-- Name: notifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.notifications_id_seq', 1, false);


--
-- Name: photos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.photos_id_seq', 1, false);


--
-- Name: point_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.point_history_id_seq', 1, false);


--
-- Name: stickers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.stickers_id_seq', 1, false);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 1, false);


--
-- Name: flyway_schema_history flyway_schema_history_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flyway_schema_history
    ADD CONSTRAINT flyway_schema_history_pk PRIMARY KEY (installed_rank);


--
-- Name: asset_categories pk_asset_categories; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_categories
    ADD CONSTRAINT pk_asset_categories PRIMARY KEY (category_id, asset_id);


--
-- Name: assets pk_assets; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT pk_assets PRIMARY KEY (id);


--
-- Name: banners pk_banners; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT pk_banners PRIMARY KEY (id);


--
-- Name: categories pk_categories; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT pk_categories PRIMARY KEY (id);


--
-- Name: frame_categories pk_frame_categories; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frame_categories
    ADD CONSTRAINT pk_frame_categories PRIMARY KEY (frame_id, category_id);


--
-- Name: frames pk_frames; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frames
    ADD CONSTRAINT pk_frames PRIMARY KEY (id);


--
-- Name: liked_assets pk_liked_assets; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_assets
    ADD CONSTRAINT pk_liked_assets PRIMARY KEY (user_id, asset_id);


--
-- Name: liked_frames pk_liked_frames; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_frames
    ADD CONSTRAINT pk_liked_frames PRIMARY KEY (user_id, frame_id);


--
-- Name: notifications pk_notifications; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT pk_notifications PRIMARY KEY (id);


--
-- Name: owned_frames pk_owned_frames; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owned_frames
    ADD CONSTRAINT pk_owned_frames PRIMARY KEY (user_id, frame_id);


--
-- Name: photos pk_photos; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT pk_photos PRIMARY KEY (id);


--
-- Name: point_history pk_point_history; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_history
    ADD CONSTRAINT pk_point_history PRIMARY KEY (id);


--
-- Name: reserved_nicknames pk_reserved_nicknames; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reserved_nicknames
    ADD CONSTRAINT pk_reserved_nicknames PRIMARY KEY (nickname);


--
-- Name: users pk_users; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT pk_users PRIMARY KEY (id);


--
-- Name: flyway_schema_history_s_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history USING btree (success);


--
-- Name: idx_assets_creator_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assets_creator_id ON public.assets USING btree (creator_id);


--
-- Name: idx_assets_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assets_deleted_at ON public.assets USING btree (deleted_at);


--
-- Name: idx_frames_creator_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_frames_creator_id ON public.frames USING btree (creator_id);


--
-- Name: idx_frames_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_frames_deleted_at ON public.frames USING btree (deleted_at);


--
-- Name: idx_frames_share_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_frames_share_id ON public.frames USING btree (share_id);


--
-- Name: idx_reserved_nicknames_release_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reserved_nicknames_release_at ON public.reserved_nicknames USING btree (release_at);


--
-- Name: idx_users_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_deleted_at ON public.users USING btree (deleted_at);


--
-- Name: idx_users_nickname; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_users_nickname ON public.users USING btree (nickname) WHERE ((deleted_at IS NULL) AND (nickname IS NOT NULL));


--
-- Name: idx_users_provider_provider_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_users_provider_provider_id ON public.users USING btree (provider, provider_id) WHERE ((deleted_at IS NULL) AND (provider IS NOT NULL));


--
-- Name: asset_categories fk_assets_to_asset_categories; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_categories
    ADD CONSTRAINT fk_assets_to_asset_categories FOREIGN KEY (asset_id) REFERENCES public.assets(id);


--
-- Name: liked_assets fk_assets_to_liked_assets; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_assets
    ADD CONSTRAINT fk_assets_to_liked_assets FOREIGN KEY (asset_id) REFERENCES public.assets(id);


--
-- Name: asset_categories fk_categories_to_asset_categories; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_categories
    ADD CONSTRAINT fk_categories_to_asset_categories FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- Name: frame_categories fk_categories_to_frame_categories; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frame_categories
    ADD CONSTRAINT fk_categories_to_frame_categories FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- Name: frame_categories fk_frames_to_frame_categories; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frame_categories
    ADD CONSTRAINT fk_frames_to_frame_categories FOREIGN KEY (frame_id) REFERENCES public.frames(id);


--
-- Name: liked_frames fk_frames_to_liked_frames; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_frames
    ADD CONSTRAINT fk_frames_to_liked_frames FOREIGN KEY (frame_id) REFERENCES public.frames(id);


--
-- Name: owned_frames fk_frames_to_owned_frames; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owned_frames
    ADD CONSTRAINT fk_frames_to_owned_frames FOREIGN KEY (frame_id) REFERENCES public.frames(id);


--
-- Name: photos fk_frames_to_photos; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT fk_frames_to_photos FOREIGN KEY (frame_id) REFERENCES public.frames(id);


--
-- Name: frames fk_users_to_frames; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frames
    ADD CONSTRAINT fk_users_to_frames FOREIGN KEY (creator_id) REFERENCES public.users(id);


--
-- Name: liked_assets fk_users_to_liked_assets; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_assets
    ADD CONSTRAINT fk_users_to_liked_assets FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: liked_frames fk_users_to_liked_frames; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.liked_frames
    ADD CONSTRAINT fk_users_to_liked_frames FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: notifications fk_users_to_notifications; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT fk_users_to_notifications FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: owned_frames fk_users_to_owned_frames; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owned_frames
    ADD CONSTRAINT fk_users_to_owned_frames FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: photos fk_users_to_photos; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT fk_users_to_photos FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: point_history fk_users_to_point_history; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.point_history
    ADD CONSTRAINT fk_users_to_point_history FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: assets fk_users_to_stickers; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assets
    ADD CONSTRAINT fk_users_to_stickers FOREIGN KEY (creator_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict dxMHbZJHlVkAGxjTfeXhbedRnALqah3M7aM42Gk7fTOA3b97TWZouapQQjEYGS7

