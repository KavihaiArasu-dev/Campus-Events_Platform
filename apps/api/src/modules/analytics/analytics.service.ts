import { EventModel } from '../events/event.model.js';

export async function getEventAnalytics() {
  return EventModel.aggregate([
    {
      $group: {
        _id: {
          category: '$category',
          month: { $dateToString: { format: '%Y-%m', date: '$startsAt' } },
        },
        eventCount: { $sum: 1 },
        confirmedBookings: { $sum: '$confirmedCount' },
        totalCapacity: { $sum: '$capacity' },
        avgRating: {
          $avg: {
            $cond: [{ $gt: ['$reviewCount', 0] }, '$averageRating', null],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        category: '$_id.category',
        month: '$_id.month',
        eventCount: 1,
        confirmedBookings: 1,
        fillRatePercent: {
          $cond: [
            { $gt: ['$totalCapacity', 0] },
            { $round: [{ $multiply: [{ $divide: ['$confirmedBookings', '$totalCapacity'] }, 100] }, 2] },
            0,
          ],
        },
        averageRating: {
          $cond: [{ $ifNull: ['$avgRating', false] }, { $round: ['$avgRating', 2] }, 0],
        },
      },
    },
    { $sort: { month: -1, category: 1 } },
  ]);
}
