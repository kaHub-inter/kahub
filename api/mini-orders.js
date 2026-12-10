import {neon} from '@neondatabase/serverless';
import {orderHandler} from '../orders/core.js';
import {ordersConnection} from '../orders/environment.js';
const url = ordersConnection();
export default orderHandler({sql:url ? neon(url) : null});
