import {neon} from '@neondatabase/serverless';
import {ordersConnection} from '../orders/environment.js';
import {catalogHandler} from '../catalog/core.js';
const url=ordersConnection();
export default catalogHandler({sql:url?neon(url):null});
