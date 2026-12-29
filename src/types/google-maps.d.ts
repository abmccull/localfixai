declare module '@google/maps' {
  export enum PlaceInputType {
    textQuery = 'textquery',
    phoneNumber = 'phonenumber',
  }

  interface PlacesResponse {
    data: {
      status?: string;
      results?: Array<Record<string, unknown>>;
      result?: Record<string, unknown>;
      candidates?: Array<Record<string, unknown>>;
    };
  }

  export class Client {
    constructor(options?: Record<string, unknown>);
    placesNearby(params: Record<string, unknown>): Promise<PlacesResponse>;
    textSearch(params: Record<string, unknown>): Promise<PlacesResponse>;
    placeDetails(params: Record<string, unknown>): Promise<PlacesResponse>;
    findPlace(params: Record<string, unknown>): Promise<PlacesResponse>;
  }
}
