import {
  areaDescription,
  createLocationRepository,
  displayName,
  PANAJI,
  parseGeocodingResults,
} from '../src/services/locationService';

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

describe('parseGeocodingResults', () => {
  test('parses a full Open-Meteo result', () => {
    const [paris] = parseGeocodingResults({
      results: [
        {
          id: 2988507,
          name: 'Paris',
          latitude: 48.85341,
          longitude: 2.3488,
          admin1: 'Île-de-France',
          country: 'France',
          country_code: 'FR',
          timezone: 'Europe/Paris',
        },
      ],
    });
    expect(paris).toEqual({
      id: 2988507,
      name: 'Paris',
      latitude: 48.85341,
      longitude: 2.3488,
      region: 'Île-de-France',
      country: 'France',
      countryCode: 'FR',
      timezone: 'Europe/Paris',
    });
    expect(displayName(paris)).toBe('Paris, Île-de-France');
    expect(areaDescription(paris)).toBe('Île-de-France, France');
  });

  test('handles missing optional fields and whole-number coordinates', () => {
    const [place] = parseGeocodingResults({ results: [{ id: 1, name: 'Nowhere', latitude: 10, longitude: 20 }] });
    expect(place.region).toBeNull();
    expect(displayName(place)).toBe('Nowhere');
    expect(areaDescription(place)).toBe('');
  });

  test('does not repeat a region with the same name', () => {
    expect(displayName({ name: 'Delhi', region: 'Delhi' })).toBe('Delhi');
  });

  test('returns an empty list when Open-Meteo omits "results"', () => {
    expect(parseGeocodingResults({ generationtime_ms: 0.5 })).toEqual([]);
  });

  test('the default location is Panaji, Goa', () => {
    expect(displayName(PANAJI)).toBe('Panaji, Goa');
    expect(areaDescription(PANAJI)).toBe('Goa, India');
  });
});

describe('location repository', () => {
  test('does not call the API for empty or 1-letter queries', async () => {
    const fetchImpl = jest.fn();
    const repo = createLocationRepository({ fetchImpl });
    await expect(repo.search('')).resolves.toEqual([]);
    await expect(repo.search('  m ')).resolves.toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('trims the query and returns typed results', async () => {
    const fetchImpl = jest.fn(async () =>
      ok({ results: [{ id: 1275339, name: 'Mumbai', latitude: 19.07283, longitude: 72.88261, country: 'India' }] }),
    );
    const results = await createLocationRepository({ fetchImpl }).search('  Mumbai ');

    expect(fetchImpl.mock.calls[0][0]).toBe(
      'https://geocoding-api.open-meteo.com/v1/search?name=Mumbai&count=10&language=en&format=json',
    );
    expect(results.map((r) => r.name)).toEqual(['Mumbai']);
  });

  test('a failed search throws a friendly error', async () => {
    const fetchImpl = async () => {
      throw new TypeError('Network request failed');
    };
    await expect(createLocationRepository({ fetchImpl }).search('Mumbai')).rejects.toMatchObject({
      kind: 'network',
    });
  });
});
