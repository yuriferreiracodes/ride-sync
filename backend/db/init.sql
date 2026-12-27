CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE places (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    address  TEXT NOT NULL,
    location GEOGRAPHY(POINT, 4326) NOT NULL
);

CREATE TABLE rides (
    id           UUID PRIMARY KEY,
    session_id   UUID NOT NULL,
    status       TEXT NOT NULL,
    pickup_id    TEXT NOT NULL REFERENCES places (id),
    dropoff_id   TEXT NOT NULL REFERENCES places (id),
    route        GEOGRAPHY(LINESTRING, 4326) NOT NULL,
    fare_cents   INTEGER NOT NULL CHECK (fare_cents > 0),
    rating       SMALLINT CHECK (rating BETWEEN 1 AND 5),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rides_session_id_idx ON rides (session_id);

INSERT INTO places (id, name, address, location) VALUES
    ('bayfront-park', 'Bayfront Park',        '301 Biscayne Blvd',             'POINT(-80.1880 25.7745)'),
    ('bayside',       'Bayside Marketplace',  '401 Biscayne Blvd',             'POINT(-80.1871 25.7782)'),
    ('kaseya-center', 'Kaseya Center',        '601 Biscayne Blvd',             'POINT(-80.1879 25.7814)'),
    ('brickell',      'Brickell City Centre', '701 S Miami Ave',               'POINT(-80.1929 25.7674)'),
    ('art-museum',    'Pérez Art Museum',     '1103 Biscayne Blvd',            'POINT(-80.1863 25.7860)'),
    ('wynwood',       'Wynwood Walls',        '2520 NW 2nd Ave',               'POINT(-80.1997 25.8011)'),
    ('ballpark',      'loanDepot park',       '501 Marlins Way',               'POINT(-80.2196 25.7781)'),
    ('domino-park',   'Domino Park',          '1444 SW 8th St, Little Havana', 'POINT(-80.2194 25.7655)'),
    ('vizcaya',       'Vizcaya Museum',       '3251 S Miami Ave',              'POINT(-80.2116 25.7447)'),
    ('south-pointe',  'South Pointe Park',    '1 Washington Ave, Miami Beach', 'POINT(-80.1334 25.7659)'),
    ('lincoln-road',  'Lincoln Road Mall',    'Lincoln Rd, Miami Beach',       'POINT(-80.1365 25.7903)'),
    ('lummus-park',   'Lummus Park',          'Ocean Dr, Miami Beach',         'POINT(-80.1299 25.7806)'),
    ('airport',       'Miami Airport',        '2100 NW 42nd Ave',              'POINT(-80.2790 25.7955)');
