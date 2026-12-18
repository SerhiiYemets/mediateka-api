# Spec: Filter the media list by type

Roadmap task: "Filter the media list by type". This spec describes what the feature does, not how to build it.

## Goal

A user can get only the media items of one type. A client turns the filter on with the `type` query parameter of `GET /media`. Without `type`, the list contains items of all types, as today.

## Behavior

The feature is done when every item below is true.

### Turning the filter on

1. Without `type`, `GET /media` returns items of all types, as today.
2. With `type`, `GET /media` returns only the items of that type.
3. A request selects at most one type.

### Valid values

4. The only valid values of `type` are `book`, `movie`, `series` and `game`.
5. Values are case-sensitive: only these exact lowercase values are valid.

### Invalid parameters

All errors below return `400` in the current validation error shape, `{ message, errors: { field: [...] } }`, with `type` as the field.

6. An unknown value, for example `type=podcast`.
7. A value in another case, for example `type=Book` or `type=BOOK`.
8. An empty value: `type=`.
9. `type` that appears more than once in one request, even when the values are the same.

### Filters, sort and pagination

10. The `type` filter works together with the `status` filter: the list contains only items that match both.
11. The API first applies every filter in the request, then sorts the whole filtered list, then takes the requested page.
12. `totalItems` and `totalPages` count only the items that match every filter in the request.
13. When no item matches, the response is `200` with an empty `items`, `totalItems` is `0` and `totalPages` is `0`.
14. The response shape stays the same: `items`, `page`, `perPage`, `totalItems`, `totalPages`.
15. The default order, the rating sort and pagination keep their current rules.

### Unchanged rules

16. Every current rule of the API stays as it is.
17. Users never see other users' items, with or without the filter.
18. The description of `GET /media` in `docs/openapi.yaml` covers `type`, its allowed values and the `400` cases (rule from `CLAUDE.md`).

## Edge cases

- `?type=book&status=completed`: only completed books.
- `?type=book&sort=rating&order=asc&page=2`: the books sorted by rating, lowest first, then the second page of that list.
- The user has no items of the requested type: `200`, `items` is empty, `totalItems` and `totalPages` are `0`.
- The requested type has items, but none of them match `status`: the same empty response.
- Another user has items of the requested type: they do not appear and do not count in `totalItems`.
- `?type=Book` or `?type=BOOK`: `400` with `type` as the field.
- `?type=`: `400` with `type` as the field.
- `?type=book&type=book` or `?type=book&type=game`: `400` with `type` as the field.

## Out of scope

- A filter by several types in one request.
- New media types, or changes to the current four.
- Search by title, and filters by other fields: rating, completion date, creation date.
- A filter "every type except this one".
- Sorting or grouping the list by type.
- Item counts per type in the response.
- Changes to creating, reading, updating and deleting items.
- Changes to the validation of `status`, `page`, `perPage`, `sort` and `order`, to the default page size and to its maximum.

## Open questions

None.
